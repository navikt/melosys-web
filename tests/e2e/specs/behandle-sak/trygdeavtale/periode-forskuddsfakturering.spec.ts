import { test, expect } from "../../../recording/fixtures";
import { TrygdeavtalePage } from "../../../pages/behandling/trygdeavtale.page";
import { mockTrygdeavtale, TrygdeavtaleMock } from "../../../mocks/trygdeavtaleMock";

/**
 * E2E-tester for perioden i Bestemmelse når forskuddsfakturering for Avtaleland er på (MELOSYS-8397).
 *
 * Testene verifiserer at en ny til-dato lagres i flyten (PUT /trygdeavtale-flyt/{id}) og i melosys-api
 * (POST /api/lovvalgsperioder/{id}), og at Trygdeavgift kommer etter Bestemmelse.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/trygdeavtaleMock.ts).
 */

const VURDERING = {
  virksomhet: "999999999",
  vedtak: "JA_FATTE_VEDTAK",
  bestemmelse: "CAN_ART6_2",
  tilleggsbestemmelse: "CAN_ART8",
  erTrygdeavgiftGyldig: true,
};

test.describe("Trygdeavtale - perioden med forskuddsfakturering", () => {
  let mock: TrygdeavtaleMock;
  let trygdeavtale: TrygdeavtalePage;

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test.beforeEach(({ page }) => {
    trygdeavtale = new TrygdeavtalePage(page);
  });

  test("endrer til-dato i Bestemmelse, lagrer lovvalgsperioden og går videre til Trygdeavgift", async ({ page }) => {
    mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, forskuddsfakturering: true });
    await trygdeavtale.goto(mock.url);
    await trygdeavtale.bekreftInngang();
    await trygdeavtale.bekreftVirksomhet();
    await trygdeavtale.verifiserPeriode("01.01.2026", "31.12.2026");
    await expect(page.locator("ul.stegLinje").getByRole("button", { name: "Familie" })).toBeVisible();

    await trygdeavtale.endreTilDato("30.06.2026");

    await trygdeavtale.verifiserPeriode("01.01.2026", "30.06.2026");
    await expect.poll(() => mock.flytLagringer.at(-1)?.lovvalgsperiodeTom).toBe("2026-06-30");
    await expect
      .poll(() => mock.lovvalgsperiodeLagringer.at(-1)?.[0])
      .toMatchObject({ fomDato: "2026-01-01", tomDato: "2026-06-30", lovvalgsbestemmelse: "CAN_ART6_2" });
    // En endret periode nullstiller trygdeavgiftsstatusen i flyten, så Familie og Vedtak forsvinner.
    await expect(page.locator("ul.stegLinje").getByRole("button", { name: "Familie" })).toHaveCount(0);

    await trygdeavtale.bekreftBestemmelseTilTrygdeavgift();
    await trygdeavtale.verifiserIngenPeriode();
  });

  test.describe("endret søknadsperiode i Inngang", () => {
    const ALLE_STEG = ["Inngang", "Virksomhet", "Bestemmelse", "Trygdeavgift", "Familie", "Vedtak"];

    test("viser bare Inngang til endringen er bekreftet med oppfrisking", async ({ page }) => {
      mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, forskuddsfakturering: true });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.verifiserStegliste(ALLE_STEG);

      await trygdeavtale.fyllPeriode("01.01.2026", "30.06.2026");

      await trygdeavtale.verifiserStegliste(["Inngang"]);
      await trygdeavtale.bekreftInngangMedOppfrisking();

      // Oppfriskingen tømmer resultatet i melosys-trygdeavtale. Mocken gjør ikke det, så alle stegene kommer tilbake.
      await expect.poll(() => mock.antallOppfriskninger()).toBe(1);
      await trygdeavtale.verifiserStegliste(ALLE_STEG);
    });

    test("viser alle stegene igjen når perioden settes tilbake", async ({ page }) => {
      mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, forskuddsfakturering: true });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.fyllPeriode("01.01.2026", "30.06.2026");
      await trygdeavtale.verifiserStegliste(["Inngang"]);

      await trygdeavtale.fyllPeriode("01.01.2026", "31.12.2026");

      await trygdeavtale.verifiserStegliste(ALLE_STEG);
    });

    test("uten forskuddsfakturering vises alle stegene som før", async ({ page }) => {
      mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, forskuddsfakturering: false });
      await trygdeavtale.goto(mock.url);
      const stegUtenTrygdeavgift = ["Inngang", "Virksomhet", "Bestemmelse", "Familie", "Vedtak"];
      await trygdeavtale.verifiserStegliste(stegUtenTrygdeavgift);

      await trygdeavtale.fyllPeriode("01.01.2026", "30.06.2026");
      await expect.poll(() => mock.mottatteOpplysningerLagringer.at(-1)?.data.periode.tom).toBe("2026-06-30");

      await trygdeavtale.verifiserStegliste(stegUtenTrygdeavgift);
    });
  });
});
