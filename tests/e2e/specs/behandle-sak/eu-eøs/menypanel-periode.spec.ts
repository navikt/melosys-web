import { test, expect } from "../../../recording/fixtures";
import { mockEuEosArbeidFlereLand } from "../../../mocks/euEosArbeidFlereLandMock";
import { SoknadslandPage } from "../../../pages/behandling/soknadsland.page";

const OPPRINNELIG_PERIODE = "01.10.2027 - 31.10.2027";
const ENDRET_PERIODE = "01.10.2027 - 15.11.2027";
const ENDRET_SLUTTDATO = "15.11.2027";
const ENDRET_PERIODE_ISO = { fom: "2027-10-01", tom: "2027-11-15" };

test("avviser sluttdato før startdato og beholder perioden ved «Avbryt»", async ({ page }) => {
  const mock = await mockEuEosArbeidFlereLand(page);
  const menypanel = new SoknadslandPage(page);
  await menypanel.goto(mock.url);
  await menypanel.verifiserPeriode(OPPRINNELIG_PERIODE);

  await menypanel.redigerPeriode();
  await menypanel.endreSluttdato("30.09.2027");
  await menypanel.verifiserUgyldigPeriode("Tidligere enn f.o.m.-dato");
  await menypanel.endreSluttdato(ENDRET_SLUTTDATO);
  await menypanel.avbrytPeriode();
  await menypanel.verifiserPeriode(OPPRINNELIG_PERIODE);
  await menypanel.redigerPeriode();
  await menypanel.verifiserSluttdato("31.10.2027");
  await menypanel.spolFrem(1500);

  for (const periode of mock.periodeLagringer) {
    expect(periode, "Ved avbrudd skal bare opprinnelig periode være sendt").toEqual({
      fom: "2027-10-01",
      tom: "2027-10-31",
    });
  }
  expect(mock.antallOppfriskninger(), "Avbryt skal ikke oppfriske registeropplysninger").toBe(0);
  expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
});

test("lagrer ny periode og oppfrisker registeropplysninger når søknadsland er kjent", async ({ page }) => {
  const mock = await mockEuEosArbeidFlereLand(page);
  const menypanel = new SoknadslandPage(page);
  await menypanel.goto(mock.url);
  await menypanel.redigerPeriode();
  await menypanel.endreSluttdato(ENDRET_SLUTTDATO);
  await menypanel.lagrePeriode();

  await menypanel.verifiserPeriode(ENDRET_PERIODE);
  await expect.poll(mock.antallOppfriskninger, { message: "Registeropplysninger skal oppfriskes" }).toBe(1);
  expect(mock.periodeLagringer.at(-1), "POST skal inneholde ny periode").toEqual(ENDRET_PERIODE_ISO);
  expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
});

test("viser ny periode uten å sende eller oppfriske før søknadsland er oppgitt", async ({ page }) => {
  const mock = await mockEuEosArbeidFlereLand(page, { landkoder: [] });
  const menypanel = new SoknadslandPage(page);
  await menypanel.goto(mock.url);
  await menypanel.redigerPeriode();
  await menypanel.endreSluttdato(ENDRET_SLUTTDATO);
  await menypanel.lagrePeriode();

  await menypanel.verifiserPeriode(ENDRET_PERIODE);
  await menypanel.spolFrem(1500);
  expect(mock.periodeLagringer, "Ingen POST uten søknadsland").toEqual([]);
  expect(mock.antallOppfriskninger(), "Ingen oppfrisking uten søknadsland").toBe(0);
  await menypanel.rediger();
  await menypanel.velg("Sverige", "sve");
  await menypanel.velg("Finland", "fin");
  await menypanel.lagre();
  await expect.poll(mock.antallOppfriskninger, { message: "Oppfrisk etter valg av land" }).toBe(1);
  expect(mock.periodeLagringer.at(-1), "Den nye perioden skal følge landene").toEqual(ENDRET_PERIODE_ISO);
  expect(mock.lagretSoeknadsland(), "Valgte land skal sendes").toEqual({
    landkoder: ["SE", "FI"],
    flereLandUkjentHvilke: false,
  });
  expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
});

test("viser lagret periode og land uten redigering eller autolagring i innsyn", async ({ page }) => {
  const mock = await mockEuEosArbeidFlereLand(page, { innsyn: true });
  const menypanel = new SoknadslandPage(page);
  await menypanel.goto(mock.url);
  await menypanel.verifiserPeriode(OPPRINNELIG_PERIODE);
  await menypanel.verifiserLagredeLand("Sverige og Finland");
  await menypanel.verifiserSkrivebeskyttet();
  await menypanel.spolFrem(1500);

  expect(mock.periodeLagringer, "Innsyn skal ikke autolagre").toEqual([]);
  expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
});
