import { test, expect } from "../../../recording/fixtures";
import { mockTrygdeavtale } from "../../../mocks/trygdeavtaleMock";
import { MENYPUNKT, MenypanelArbeidsstederPage } from "../../../pages/behandling/menypanel-arbeidssteder.page";

test("Henter stegene på nytt når barn legges til og fjernes", async ({ page }) => {
  const mock = await mockTrygdeavtale(page, { utfylt: true });
  const panel = new MenypanelArbeidsstederPage(page);
  const antallFlytkall = () =>
    mock.kall.filter((k) => k.method === "GET" && k.path.startsWith("/trygdeavtale-flyt/")).length;
  await page.clock.install();
  await panel.goto(mock.url);
  await panel.åpne(MENYPUNKT.FAMILIE);
  const før = antallFlytkall();
  await panel.leggTil("Legg til barn");
  await panel.fyllInn("F.nr./d-nr./fødselsdato", "01.01.2018");
  await panel.fyllInn("Fullt navn", "Test Barn");
  await panel.lagre("Barn");
  await expect
    .poll(() => mock.mottatteOpplysningerLagringer.at(-1)?.data)
    .toMatchObject({
      personOpplysninger: { medfolgendeFamilie: [{ navn: "Test Barn", fnr: "01.01.2018" }] },
    });
  await expect.poll(antallFlytkall).toBeGreaterThan(før);
  const etter = antallFlytkall();
  await panel.rediger("Barn");
  await page.clock.runFor(900);
  await panel.slett("Barn", "Slett barn");
  await expect
    .poll(() => mock.mottatteOpplysningerLagringer.at(-1)?.data)
    .toMatchObject({
      personOpplysninger: { medfolgendeFamilie: [] },
    });
  await expect.poll(antallFlytkall).toBeGreaterThan(etter);
  expect(mock.ikkeMockedeKall).toEqual([]);
});
