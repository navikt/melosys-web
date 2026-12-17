import { Page } from "@playwright/test";
import fixture from "./eu-eos-arbeid-flere-land.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";
import type { MottatteOpplysningerRequest, Soeknadsland } from "./ftrlInngangMock";

/**
 * Mocker alle API- og GraphQL-kall for en EU/EØS-behandling (Arbeid i flere land) i saksbehandlingen,
 * inkludert autolagring av mottatte opplysninger og oppfrisking av registeropplysninger fra menypanelet.
 *
 * Fixturen har periode og søknadsland Sverige og Finland.
 */

export interface Avklartefakta {
  avklartefaktaKode: string;
  fakta: string[];
  begrunnelseKoder: string[];
}

export interface Mottakerinstitusjon {
  id: string;
  navn: string;
  landkode: string;
}

/** Body i POST /api/fagsaker/{saksnummer}/henlegg-videresend */
export interface VideresendRequest {
  mottakerinstitusjon: string | null;
  fritekst: string | null;
  ytterligereInformasjonSed?: string | null;
  a008Formaal?: string | null;
  vedlegg: { journalpostID: string; dokumentID: string }[];
}

export interface EuEosArbeidFlereLandMock {
  url: string;
  /** Body for hvert kall til POST /api/avklartefakta/{id} */
  avklartefaktaLagringer: Avklartefakta[][];
  /** Søknadsland i siste lagring av mottatte opplysninger */
  lagretSoeknadsland: () => Soeknadsland | undefined;
  soeknadslandLagringer: Soeknadsland[];
  periodeLagringer: { fom: string; tom: string }[];
  antallOppfriskninger: () => number;
  /** Body for hvert kall til POST /api/fagsaker/{saksnummer}/henlegg-videresend */
  videresendKall: VideresendRequest[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

/**
 * @param mottakerinstitusjoner Overstyrer institusjonene i Sverige som kan motta SED A008 (fixturen har én).
 */
export async function mockEuEosArbeidFlereLand(
  page: Page,
  {
    mottakerinstitusjoner,
    landkoder,
    innsyn = false,
  }: { mottakerinstitusjoner?: Mottakerinstitusjon[]; landkoder?: string[]; innsyn?: boolean } = {},
): Promise<EuEosArbeidFlereLandMock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const getResponser: Record<string, unknown> = structuredClone(fixture.get);
  const mottatteOpplysningerPath = `/api/mottatteopplysninger/${behandlingID}`;
  const mottatteOpplysninger = getResponser[mottatteOpplysningerPath] as {
    data: MottatteOpplysningerRequest["data"] & { periode: { fom: string; tom: string } };
  };
  if (landkoder) {
    mottatteOpplysninger.data.soeknadsland = { landkoder, flereLandUkjentHvilke: false };
  }
  if (innsyn) {
    const behandling = getResponser[`/api/behandlinger/${behandlingID}`] as { redigerbart: boolean };
    behandling.redigerbart = false;
  }
  const ikkeMockedeKall: string[] = [];
  let antallOppfriskninger = 0;
  const soeknadslandLagringer: Soeknadsland[] = [];
  const periodeLagringer: EuEosArbeidFlereLandMock["periodeLagringer"] = [];
  const avklartefaktaLagringer: Avklartefakta[][] = [];
  const videresendKall: VideresendRequest[] = [];
  // Etter videresending navigeres det til forsiden, som ikke er mocket
  let erVideresendt = false;
  if (mottakerinstitusjoner) {
    getResponser["/api/eessi/mottakerinstitusjoner/LA_BUC_03"] = mottakerinstitusjoner;
  }

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "GET" && pathname === `/api/saksopplysninger/oppfriskning/${behandlingID}`) {
        antallOppfriskninger++;
        return route.fulfill({ status: 204 });
      }

      if (method === "GET" && pathname in getResponser) {
        return svarJson(route, getResponser[pathname]);
      }

      if (method === "POST" && pathname === mottatteOpplysningerPath) {
        mottatteOpplysninger.data = (request.postDataJSON() as typeof mottatteOpplysninger).data;
        soeknadslandLagringer.push(mottatteOpplysninger.data.soeknadsland);
        periodeLagringer.push(mottatteOpplysninger.data.periode);
        return svarJson(route, mottatteOpplysninger);
      }

      if (method === "POST" && pathname === `/api/avklartefakta/${behandlingID}`) {
        avklartefaktaLagringer.push(request.postDataJSON() as Avklartefakta[]);
      }

      // Stegvelgeren sender ingen vilkår i dette løpet, og backend beholder inngangsvilkåret i svaret
      if (method === "POST" && pathname === `/api/vilkaar/${behandlingID}`) {
        return svarJson(route, getResponser[pathname]);
      }

      // Stegvelgeren lagrer perioder og avklarte fakta ved stegbytte, og backend svarer med det som ble lagret
      if (method === "POST" && pathname in getResponser) {
        return svarJson(route, request.postDataJSON());
      }

      if (method === "POST" && pathname === `/api/fagsaker/${saksnummer}/henlegg-videresend`) {
        erVideresendt = true;
        videresendKall.push(request.postDataJSON() as VideresendRequest);
        return route.fulfill({ status: 204 });
      }

      if (!erVideresendt) ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    url: `/melosys/EU_EOS/saksbehandling/${saksnummer}?behandlingID=${behandlingID}`,
    avklartefaktaLagringer,
    lagretSoeknadsland: () => soeknadslandLagringer.at(-1),
    soeknadslandLagringer,
    periodeLagringer,
    antallOppfriskninger: () => antallOppfriskninger,
    videresendKall,
    ikkeMockedeKall,
  };
}
