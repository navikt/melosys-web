import { Page } from "@playwright/test";
import fixture from "./eu-eos-a1-anmodning-unntak.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker alle API- og GraphQL-kall for en EU/EØS-behandling «A1 / Anmodning om unntak på papir»
 * (unntaksregistrering), inkludert lagring av mottatte opplysninger fra steget «Inngang».
 *
 * Fixturen har periode 2027 og verken avsenderland eller lovvalgsland. Behandlingen mangler registeropplysninger
 * til de er oppfrisket, og har dem etterpå (\`behandlingEtterOppfriskning\`).
 */

export interface AttestOpplysninger {
  avsenderland: string | null;
  lovvalgsland: string | null;
}

export interface EuEosA1AnmodningUnntakMock {
  url: string;
  /** Avsenderland og lovvalgsland i hvert kall til POST /api/mottatteopplysninger/{id} */
  mottatteOpplysningerLagringer: AttestOpplysninger[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export async function mockEuEosA1AnmodningUnntak(page: Page): Promise<EuEosA1AnmodningUnntakMock> {
  const { saksnummer, behandlingID, graphql, behandlingEtterOppfriskning } = fixture;
  const getResponser: Record<string, unknown> = structuredClone(fixture.get);
  const mottatteOpplysningerPath = `/api/mottatteopplysninger/${behandlingID}`;
  const mottatteOpplysninger = getResponser[mottatteOpplysningerPath] as { data: object };
  const ikkeMockedeKall: string[] = [];
  const mottatteOpplysningerLagringer: AttestOpplysninger[] = [];

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      // «Bekreft og fortsett» oppfrisker registeropplysninger før neste steg
      if (method === "GET" && pathname === `/api/saksopplysninger/oppfriskning/${behandlingID}`) {
        getResponser[`/api/behandlinger/${behandlingID}`] = behandlingEtterOppfriskning;
        return route.fulfill({ status: 204 });
      }

      if (method === "GET" && pathname in getResponser) {
        return svarJson(route, getResponser[pathname]);
      }

      if (method === "POST" && pathname === mottatteOpplysningerPath) {
        const { data } = request.postDataJSON() as { data: AttestOpplysninger };
        mottatteOpplysningerLagringer.push({ avsenderland: data.avsenderland, lovvalgsland: data.lovvalgsland });
        mottatteOpplysninger.data = data;
        return svarJson(route, mottatteOpplysninger);
      }

      ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    url: `/melosys/EU_EOS/unntaksregistrering/${saksnummer}/?behandlingID=${behandlingID}`,
    mottatteOpplysningerLagringer,
    ikkeMockedeKall,
  };
}
