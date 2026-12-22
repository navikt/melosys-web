import { test, expect } from "../../../recording/fixtures";
import { SoknadslandPage } from "../../../pages/behandling/soknadsland.page";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { EuEosArbeidFlereLandMock, mockEuEosArbeidFlereLand } from "../../../mocks/euEosArbeidFlereLandMock";

/**
 * E2E-tester for redigering av søknadsland i menypunktet «Periode og land» på en EU/EØS-behandling.
 *
 * Land var tidligere react-select multiselect og er byttet til Aksel Combobox.
 * Menypanelet autolagrer mottatte opplysninger ved endring, og «Lagre» oppfrisker registeropplysninger.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArbeidFlereLandMock.ts).
 */

const LAND = { SVERIGE: "Sverige", FINLAND: "Finland", DANMARK: "Danmark" };
const FLERE_LAND_UKJENT_HVILKE = "Flere land. Ikke kjent hvilke.";
const INNGANG = "Kontroller inngangsvilkår";
const BOSTED = "Vurder bosted («sentrum for livsinteresser»)";
const LAND_FEIL = "Land - Det er påkrevd med to eller flere land for dette behandlingstemaet";

test("raske landendringer gir én autolagring ett sekund etter siste endring", async ({ page }) => {
  const mock = await mockEuEosArbeidFlereLand(page, { landkoder: ["SE", "FI", "DK", "NO"] });
  const soknadsland = new SoknadslandPage(page);
  await soknadsland.goto(mock.url);
  await soknadsland.rediger();
  await soknadsland.stoppKlokken();
  await expect.poll(mock.lagretSoeknadsland, { message: "Vent på autolagringen ved åpning" }).toEqual({
    landkoder: ["SE", "FI", "DK", "NO"],
    flereLandUkjentHvilke: false,
  });
  const førRedigering = mock.soeknadslandLagringer.length;

  await soknadsland.fjern(LAND.SVERIGE);
  await soknadsland.spolFrem(600);
  await soknadsland.fjern(LAND.FINLAND);
  await soknadsland.spolFrem(600);
  expect(mock.soeknadslandLagringer, "Fristen skal regnes fra siste endring").toHaveLength(førRedigering);
  await soknadsland.spolFrem(400);
  await expect
    .poll(() => mock.soeknadslandLagringer.slice(førRedigering), { message: "Kun siste landvalg skal sendes" })
    .toEqual([{ landkoder: ["DK", "NO"], flereLandUkjentHvilke: false }]);
  expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
});

test("stegbytte til Bosted lagrer siste landvalg før autolagringsfristen", async ({ page }) => {
  const mock = await mockEuEosArbeidFlereLand(page, { landkoder: ["SE", "FI", "DK"] });
  const soknadsland = new SoknadslandPage(page);
  const behandling = new EosArbeidFlereLandPage(page);
  await soknadsland.goto(mock.url);
  await soknadsland.rediger();
  await soknadsland.stoppKlokken();
  await soknadsland.fjern(LAND.SVERIGE);
  await soknadsland.verifiserValgte([LAND.FINLAND, LAND.DANMARK]);
  await behandling.bekreftOgFortsett(BOSTED);
  await expect.poll(mock.lagretSoeknadsland, { message: "Stegbyttet skal sende endrede land" }).toEqual({
    landkoder: ["FI", "DK"],
    flereLandUkjentHvilke: false,
  });
  expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
});

test.describe("Søknadsland i menypanelet", () => {
  let mock: EuEosArbeidFlereLandMock;
  let soknadsland: SoknadslandPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEuEosArbeidFlereLand(page);
    soknadsland = new SoknadslandPage(page);
    await soknadsland.goto(mock.url);
  });

  test.afterEach(() => {
    if (mock) expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("autolagrer valgte land og oppfrisker registeropplysninger først ved «Lagre»", async () => {
    await soknadsland.verifiserLagredeLand("Sverige og Finland");

    await soknadsland.rediger();
    await soknadsland.verifiserValgte([LAND.SVERIGE, LAND.FINLAND]);
    await soknadsland.velg(LAND.DANMARK, "dan");
    await soknadsland.fjern(LAND.SVERIGE);
    await soknadsland.verifiserValgte([LAND.FINLAND, LAND.DANMARK]);
    await expect.poll(mock.lagretSoeknadsland).toEqual({ landkoder: ["FI", "DK"], flereLandUkjentHvilke: false });
    expect(mock.antallOppfriskninger(), "Autolagring skal ikke oppfriske registeropplysninger").toBe(0);

    const førLagring = mock.soeknadslandLagringer.length;
    await soknadsland.lagre();
    await soknadsland.verifiserLagredeLand("Finland og Danmark");
    await expect.poll(mock.antallOppfriskninger).toBe(1);
    expect(mock.soeknadslandLagringer[førLagring], "Lagre skal sende valgte land på nytt").toEqual({
      landkoder: ["FI", "DK"],
      flereLandUkjentHvilke: false,
    });
  });

  test("Backspace fjerner sist valgte land", async () => {
    await soknadsland.rediger();
    await soknadsland.velg(LAND.DANMARK, "dan");
    await soknadsland.fjernSisteMedBackspace();

    await soknadsland.verifiserValgte([LAND.SVERIGE, LAND.FINLAND]);
  });

  test("ett land blokkerer autolagring og stegbytte til saksbehandleren velger et land til", async ({ page }) => {
    const behandling = new EosArbeidFlereLandPage(page);
    await soknadsland.rediger();
    await soknadsland.fjern(LAND.SVERIGE);
    await behandling.gåTilSteg("Bosted");
    await soknadsland.verifiserPanelfeil("Utenlandsoppdraget", LAND_FEIL);
    await behandling.verifiserStegTittel(INNGANG);
    await soknadsland.spolFrem(1500);

    await soknadsland.velg(LAND.DANMARK, "dan");
    await expect.poll(mock.lagretSoeknadsland, { message: "Rettede land autolagres" }).toEqual({
      landkoder: ["FI", "DK"],
      flereLandUkjentHvilke: false,
    });
    expect(mock.soeknadslandLagringer, "Ugyldig landvalg skal ikke sendes").not.toContainEqual({
      landkoder: ["FI"],
      flereLandUkjentHvilke: false,
    });
    await behandling.bekreftOgFortsett(BOSTED);
  });

  test("Avbryt beholder siste autolagrede landvalg", async () => {
    await soknadsland.rediger();
    await soknadsland.fjern(LAND.SVERIGE);
    await soknadsland.velg(LAND.DANMARK, "dan");
    await expect.poll(mock.lagretSoeknadsland, { message: "Landene må være autolagret før Avbryt" }).toEqual({
      landkoder: ["FI", "DK"],
      flereLandUkjentHvilke: false,
    });
    await soknadsland.avbryt();
    await soknadsland.verifiserLagredeLand("Finland og Danmark");
  });

  test("Avbryt forkaster endringer før autolagring", async () => {
    await soknadsland.rediger();
    await soknadsland.stoppKlokken();
    await soknadsland.fjern(LAND.SVERIGE);
    await soknadsland.fjern(LAND.FINLAND);
    await soknadsland.klikkFlereLandUkjentHvilke();
    await soknadsland.verifiserFlereLandUkjentHvilke(true);
    await soknadsland.avbryt();

    await soknadsland.verifiserLagredeLand("Sverige og Finland");
    await soknadsland.spolFrem(1500);
    for (const land of mock.soeknadslandLagringer) {
      expect(land, "Avbrutte endringer skal ikke sendes").toEqual({
        landkoder: ["SE", "FI"],
        flereLandUkjentHvilke: false,
      });
    }

    await soknadsland.rediger();
    await soknadsland.verifiserValgte([LAND.SVERIGE, LAND.FINLAND]);
  });

  test("«Flere land. Ikke kjent hvilke.» kan bare velges uten land, og deaktiverer landvalget", async () => {
    await soknadsland.rediger();
    await soknadsland.klikkFlereLandUkjentHvilke();
    await soknadsland.verifiserFlereLandUkjentHvilke(false);

    await soknadsland.fjern(LAND.SVERIGE);
    await soknadsland.fjern(LAND.FINLAND);
    await soknadsland.klikkFlereLandUkjentHvilke();
    await soknadsland.verifiserFlereLandUkjentHvilke(true);
    await soknadsland.verifiserLandvelgerAktiv(false);
    await soknadsland.lagre();

    await soknadsland.verifiserLagredeLand(FLERE_LAND_UKJENT_HVILKE);
    await expect.poll(mock.lagretSoeknadsland).toEqual({ landkoder: [], flereLandUkjentHvilke: true });
  });
});
