import { test, expect } from "../../../recording/fixtures";
import { EosA1AnmodningUnntakPage } from "../../../pages/behandling/eos-a1-anmodning-unntak.page";
import { EuEosA1AnmodningUnntakMock, mockEuEosA1AnmodningUnntak } from "../../../mocks/euEosA1AnmodningUnntakMock";

/**
 * E2E-test for steget «Inngang» i unntaksregistrering av A1 / anmodning om unntak på papir.
 *
 * Avsenderland og lovvalgsland var tidligere Select og er byttet til Aksel Combobox med autocomplete.
 * Valgt avsenderland blir også lovvalgsland til saksbehandler endrer det. Valgene autolagres i mottatte opplysninger.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosA1AnmodningUnntakMock.ts).
 */

const STEG = {
  INNGANG: "Oppgi opplysninger fra attesten",
  UNNTAK: "Unntak medlemskap",
};

test.describe("EU/EØS A1 / anmodning om unntak på papir - Inngang", () => {
  let mock: EuEosA1AnmodningUnntakMock;
  let behandling: EosA1AnmodningUnntakPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEuEosA1AnmodningUnntak(page);
    behandling = new EosA1AnmodningUnntakPage(page);
    await behandling.goto(mock.url);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("lagrer avsenderland og lovvalgsland valgt med autocomplete", async () => {
    await behandling.avsenderland.velgMedAutocomplete("Sverige", "Sver");
    await behandling.lovvalgsland.verifiserValgt("Sverige");

    await behandling.lovvalgsland.velgMedAutocomplete("Danmark", "Dan");

    // Menypanelet autolagrer med debounce. Bekreft før lagringen er ferdig laster mottatte opplysninger på nytt og mister valgene.
    await expect
      .poll(() => mock.mottatteOpplysningerLagringer.at(-1), { message: "Siste lagring av mottatte opplysninger" })
      .toEqual({ avsenderland: "SE", lovvalgsland: "DK" });

    await behandling.bekreftOgFortsett();
    await behandling.verifiserSteg(STEG.UNNTAK);
  });
});
