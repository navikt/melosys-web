import { Page } from "@playwright/test";
import fixture from "./eu-eos-vurder-utpeking.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker alle API- og GraphQL-kall for en EU/EØS-behandling «Beslutning om lovvalg i et annet land – A003»
 * der Sverige er utpekt med grunnlag art. 87(8), slik at det må velges nøyaktig én overgangsregel.
 *
 * Fixturen har ingen lagrede overgangsregler. Bruk `overgangsregelbestemmelser` for å starte med lagrede valg.
 * `bucLukket` gjør at kontrollen svarer at BUC-en er lukket. Alle POST-kall fanges i `lagredeKall`.
 */

export interface MottatteOpplysningerRequest {
  data: { overgangsregelbestemmelser: string[] };
}

export interface Kodeverk {
  kode: string;
  term: string;
}

/** Body i POST /api/saksflyt/unntaksperioder/{id}/godkjenn */
export interface GodkjennRequest {
  varsleUtland: boolean;
  fritekst: string | null;
  endretPeriode: { fom: string; tom: string } | null;
  lovvalgsbestemmelse: string;
}

export interface LagretKall {
  path: string;
  body: unknown;
}

/** Body i POST /api/saksflyt/utpeking/{id}/avvis */
export interface AvvisRequest {
  begrunnelseUtenlandskMyndighet: string;
  vilSendeAnmodningOmMerInformasjon: boolean;
  nyttLovvalgsland: string | null;
  fritekst: string | null;
}

export interface EosVurderUtpekingMock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  godkjennKall: GodkjennRequest[];
  avvisKall: AvvisRequest[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export async function mockEosVurderUtpeking(
  page: Page,
  {
    overgangsregelbestemmelser = [],
    bucLukket = false,
  }: { overgangsregelbestemmelser?: Kodeverk[]; bucLukket?: boolean } = {},
): Promise<EosVurderUtpekingMock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const getResponser: Record<string, unknown> = structuredClone(fixture.get);
  const mottatteOpplysningerPath = `/api/mottatteopplysninger/${behandlingID}`;
  const mottatteOpplysninger = getResponser[mottatteOpplysningerPath] as { data: Record<string, unknown> };
  mottatteOpplysninger.data.overgangsregelbestemmelser = overgangsregelbestemmelser;
  getResponser[`/api/kontroll/${behandlingID}/erBucAapen`] = !bucLukket;
  const lagredeKall: LagretKall[] = [];
  const ikkeMockedeKall: string[] = [];
  const godkjennKall: GodkjennRequest[] = [];
  const avvisKall: AvvisRequest[] = [];
  // Etter godkjenning eller avvisning navigeres det til forsiden, som ikke er mocket
  let erInnsendt = false;

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "GET" && pathname in getResponser) {
        return svarJson(route, getResponser[pathname]);
      }

      if (method === "POST") {
        lagredeKall.push({ path: pathname, body: request.postDataJSON() as unknown });
      }

      // Backend returnerer et beriket objekt for mottatteopplysninger, så vi svarer med lagret GET-respons
      if (method === "POST" && pathname === mottatteOpplysningerPath) {
        return svarJson(route, getResponser[pathname]);
      }

      if (method === "POST" && pathname in getResponser) {
        return svarJson(route, request.postDataJSON());
      }

      if (method === "POST" && pathname === `/api/saksflyt/unntaksperioder/${behandlingID}/godkjenn`) {
        erInnsendt = true;
        godkjennKall.push(request.postDataJSON() as GodkjennRequest);
        return svarJson(route, {});
      }

      if (method === "POST" && pathname === `/api/saksflyt/utpeking/${behandlingID}/avvis`) {
        erInnsendt = true;
        avvisKall.push(request.postDataJSON() as AvvisRequest);
        return svarJson(route, {});
      }

      if (!erInnsendt) ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    behandlingID,
    url: `/melosys/EU_EOS/vurderutpeking/${saksnummer}/?behandlingID=${behandlingID}`,
    lagredeKall,
    godkjennKall,
    avvisKall,
    ikkeMockedeKall,
  };
}
