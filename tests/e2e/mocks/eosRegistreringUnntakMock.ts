import { Page } from "@playwright/test";
import fixture from "./eu-eos-registrering-unntak.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker alle API- og GraphQL-kall for en EU/EØS-behandling «Melding om utstasjonering – A009»
 * der den automatiske kontrollen har gitt treff (periode over 24 måneder), slik at
 * unntaksperioden må vurderes manuelt.
 */

export interface IkkeGodkjennRequest {
  ikkeGodkjentBegrunnelseKoder: string[];
  begrunnelseFritekst: string;
}

/** Tidligere lagret «Ikke godkjenn» i behandlingsresultatet */
export interface LagretAvslag {
  begrunnelseKoder: string[];
  begrunnelseFritekst: string | null;
}

export interface EosRegistreringUnntakMock {
  url: string;
  oppdateringer: string[];
  /** Request-body for hvert kall til POST .../ikkegodkjenn */
  ikkeGodkjennKall: IkkeGodkjennRequest[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export async function mockEosRegistreringUnntak(
  page: Page,
  lagretAvslag?: LagretAvslag,
  rute: "unntaksperioder" | "anmodningunntak" = "unntaksperioder",
): Promise<EosRegistreringUnntakMock> {
  const { saksnummer, behandlingID, get, graphql, kontrollfeil } = fixture;
  const resultatPath = `/api/behandlinger/${behandlingID}/resultat`;
  const getResponser: Record<string, unknown> = {
    ...get,
    ...(lagretAvslag && {
      [resultatPath]: {
        ...(get as Record<string, object>)[resultatPath],
        ...lagretAvslag,
        utfallRegistreringUnntak: "IKKE_GODKJENT",
      },
    }),
  };
  const ikkeMockedeKall: string[] = [];
  const oppdateringer: string[] = [];
  if (rute === "anmodningunntak") {
    const behandling = structuredClone(get["/api/behandlinger/9002"]);
    behandling.oppsummering.behandlingstema = {
      kode: "ANMODNING_OM_UNNTAK_HOVEDREGEL",
      term: "Anmodning om unntak fra hovedregelen",
    };
    getResponser[`/api/behandlinger/${behandlingID}`] = behandling;
    getResponser[`/api/anmodningsperioder/${behandlingID}`] = {
      anmodningsperioder: [{ id: "5", lovvalgsland: "NO", fomDato: "2026-01-01", tomDato: "2026-12-31" }],
    };
    getResponser["/api/anmodningsperioder/5/svar"] = { anmodningsperiodeSvarType: null };
  }
  const ikkeGodkjennKall: IkkeGodkjennRequest[] = [];
  // Etter innsending navigeres det til forsiden, som ikke er mocket
  let erInnsendt = false;

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "POST" && pathname === `/api/mottatteopplysninger/${behandlingID}`) {
        oppdateringer.push("lagre");
        return svarJson(route, request.postDataJSON());
      }
      if (method === "GET" && pathname === `/api/saksopplysninger/oppfriskning/${behandlingID}`) {
        oppdateringer.push("oppfrisk");
        return svarJson(route, {});
      }

      if (method === "GET" && pathname in getResponser) {
        return svarJson(route, getResponser[pathname]);
      }

      if (method === "POST" && pathname === `/api/kontroll/${behandlingID}/unntaksperiode`) {
        return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify(kontrollfeil) });
      }

      if (method === "POST" && pathname === `/api/saksflyt/unntaksperioder/${behandlingID}/ikkegodkjenn`) {
        erInnsendt = true;
        ikkeGodkjennKall.push(request.postDataJSON() as IkkeGodkjennRequest);
        return svarJson(route, {});
      }

      if (!erInnsendt) {
        ikkeMockedeKall.push(`${method} ${pathname}`);
      }
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    url: `/melosys/EU_EOS/registrering/${saksnummer}/${rute}/?behandlingID=${behandlingID}`,
    oppdateringer,
    ikkeGodkjennKall,
    ikkeMockedeKall,
  };
}
