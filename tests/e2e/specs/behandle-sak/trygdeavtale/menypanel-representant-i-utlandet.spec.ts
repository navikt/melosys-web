import { test, expect } from "../../../recording/fixtures";
import { mockTrygdeavtale, TrygdeavtaleMock } from "../../../mocks/trygdeavtaleMock";
import { MENYPUNKT, MenypanelArbeidsstederPage } from "../../../pages/behandling/menypanel-arbeidssteder.page";

/**
 * E2E-test for «Representant i utlandet» under «Arbeidssted(er)» i menypanelet på en trygdeavtale-behandling
 * (Avtaleland, YRKESAKTIV).
 *
 * Landvelgeren er alltid deaktivert og viser første søknadsland (`Skjema.LandVelger` med landkode, «Canada (CA)»).
 * Testen verifiserer visningen og det som sendes i POST /api/mottatteopplysninger/{id}.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/trygdeavtaleMock.ts).
 */

const SEKSJON = "Representant i utlandet: Representanten";

test.describe("Representant i utlandet i menypanelet", () => {
  let mock: TrygdeavtaleMock;
  let menypanel: MenypanelArbeidsstederPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockTrygdeavtale(page, { utfylt: true });
    menypanel = new MenypanelArbeidsstederPage(page);
    await menypanel.goto(mock.url);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("viser søknadslandet i deaktivert landvelger og lagrer representanten", async () => {
    await menypanel.åpne(MENYPUNKT.ARBEIDSSTEDER);
    await menypanel.leggTil("Legg til arbeidssted/representant");

    await menypanel.verifiserLandvelgerAktiv("Land", false);
    await menypanel.verifiserLand("Land", "Canada (CA)");
    await menypanel.fyllInnAdresselinje(1, "Forkast denne");
    await menypanel.slett("Representant i utlandet");
    await menypanel.leggTil("Legg til arbeidssted/representant");
    await menypanel.verifiserTomAdresselinje(1);

    await menypanel.fyllInn("Navn på arbeidssted/skip/innretning", "Representanten");
    await menypanel.fyllInnAdresselinje(1, "Main Street 1");
    await menypanel.fyllInnAdresselinje(2, "Toronto");
    await menypanel.lagre(SEKSJON);

    await menypanel.verifiserVisning(SEKSJON, "Canada", true);
    await expect
      .poll(() => mock.mottatteOpplysningerLagringer.at(-1)?.data, { message: "Lagret representant i utlandet" })
      .toMatchObject({
        representantIUtlandet: {
          representantNavn: "Representanten",
          adresselinjer: ["Main Street 1", "Toronto"],
          representantLand: "CA",
        },
        soeknadsland: { landkoder: ["CA"], flereLandUkjentHvilke: false },
      });
    await menypanel.rediger(SEKSJON);
    await menypanel.fyllInnAdresselinje(2, "Ottawa");
    await menypanel.lagre(SEKSJON);
    await expect
      .poll(() => mock.mottatteOpplysningerLagringer.at(-1)?.data)
      .toMatchObject({
        representantIUtlandet: { adresselinjer: ["Main Street 1", "Ottawa"] },
      });
    await menypanel.slett(SEKSJON);
    await expect
      .poll(() => mock.mottatteOpplysningerLagringer.at(-1)?.data)
      .toMatchObject({
        representantIUtlandet: null,
      });
  });
});
