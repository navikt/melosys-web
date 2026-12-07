import { Page } from "@playwright/test";
import fixture from "./eu-eos-godkjenn-utpeking-norge.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling «Beslutning om norsk lovvalg» fra en mottatt A003 der Norge er utpekt etter
 * art. 13(1)(a) for perioden 01.01.2031 - 31.12.2031. Ingen steg er fullført.
 *
 * Alle POST-kall fanges i `lagredeKall` slik at testene kan verifisere payload.
 * Lagrede avklartefakta og lovvalgsperioder speiles tilbake på senere GET-kall.
 * `bucLukket` gjør at kontrollen svarer at BUC-en er lukket, slik at A012 ikke kan sendes.
 * Forhåndsvisning av brev og SED svarer med en tom PDF.
 */

export interface LagretKall {
  path: string;
  body: unknown;
}

export interface EuEosGodkjennUtpekingNorgeMock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export async function mockEuEosGodkjennUtpekingNorge(
  page: Page,
  { bucLukket = false }: { bucLukket?: boolean } = {},
): Promise<EuEosGodkjennUtpekingNorgeMock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];

  get[`/api/kontroll/${behandlingID}/erBucAapen`] = !bucLukket;

  const speiles = [
    `/api/avklartefakta/${behandlingID}`,
    `/api/lovvalgsperioder/${behandlingID}`,
    `/api/anmodningsperioder/${behandlingID}`,
    `/api/utpekingsperioder/${behandlingID}`,
  ];

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "GET" && pathname in get) {
        return svarJson(route, get[pathname]);
      }

      if (method !== "POST") {
        ikkeMockedeKall.push(`${method} ${pathname}`);
        return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
      }

      const body = request.postDataJSON() as unknown;
      lagredeKall.push({ path: pathname, body });

      if (pathname.endsWith("/utkast") || pathname.includes("/utkast/")) {
        return route.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4" });
      }

      // Inngangsvilkåret sendes ikke med, og backend svarer med beriket mottatteopplysninger
      if (pathname === `/api/vilkaar/${behandlingID}` || pathname === `/api/mottatteopplysninger/${behandlingID}`) {
        return svarJson(route, get[pathname]);
      }

      if (pathname === `/api/behandlinger/${behandlingID}/tidligere-medlemsperioder`) {
        return svarJson(route, body);
      }

      if (speiles.includes(pathname)) {
        get[pathname] = body;
        return svarJson(route, body);
      }

      if (pathname === "/api/kontroll/ferdigbehandling") {
        return svarJson(route, { kontrollfeilList: [] });
      }

      if (pathname === `/api/saksflyt/vedtak/${behandlingID}/fatt`) {
        return route.fulfill({ status: 204 });
      }

      ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    behandlingID,
    url: `/melosys/EU_EOS/vurderutpeking/${saksnummer}/?behandlingID=${behandlingID}`,
    lagredeKall,
    ikkeMockedeKall,
  };
}
