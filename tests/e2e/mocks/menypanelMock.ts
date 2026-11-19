import { Page } from "@playwright/test";
import fixture from "./eu-eos-arbeid-flere-land.json" with { type: "json" };
import { mockEosBehandling } from "./eosBehandlingMock";
import { svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling (Arbeid i flere land, SØKNAD_A1_YRKESAKTIVE_EØS) for redigering i menypanelet.
 * Søknadsland er Sverige og Finland, og det er ingen arbeidssteder eller utenlandske arbeidsgivere.
 *
 * Menypanelet autolagrer mottatte opplysninger (POST /api/mottatteopplysninger/{id}, debounced) ved hver gyldig endring.
 */

export type MottatteOpplysningerData = Record<string, unknown>;

export interface MenypanelMock {
  url: string;
  /** `data` i siste lagring av mottatte opplysninger, eller undefined hvis ingenting er lagret */
  sistLagret: () => MottatteOpplysningerData | undefined;
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export async function mockMenypanelEuEos(page: Page): Promise<MenypanelMock> {
  const base = await mockEosBehandling(page, fixture);
  const mottatteOpplysningerPath = `/api/mottatteopplysninger/${base.behandlingID}`;
  const mottatteOpplysninger = structuredClone(
    (fixture.get as Record<string, unknown>)[mottatteOpplysningerPath],
  ) as object;
  let sistLagret: MottatteOpplysningerData | undefined;

  await page.route(
    (url) => url.pathname === mottatteOpplysningerPath,
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      sistLagret = (route.request().postDataJSON() as { data: MottatteOpplysningerData }).data;
      return svarJson(route, { ...mottatteOpplysninger, data: sistLagret });
    },
  );

  return { url: base.url, sistLagret: () => sistLagret, ikkeMockedeKall: base.ikkeMockedeKall };
}
