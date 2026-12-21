import { test, expect } from "../../../recording/fixtures";
import { mockEosRegistreringUnntak } from "../../../mocks/eosRegistreringUnntakMock";
import { MenypanelRegistreringPage } from "../../../pages/behandling/menypanel-registrering.page";

for (const rute of ["unntaksperioder", "anmodningunntak"] as const) {
  test(`${rute}: viser registeradresse uten oppfriskingsknapp eller autolagring`, async ({ page }) => {
    const mock = await mockEosRegistreringUnntak(page, undefined, rute);
    const panel = new MenypanelRegistreringPage(page);
    await page.clock.install();
    await panel.visPersonopplysninger(mock.url);
    await page.clock.runFor(1500);
    expect(mock.oppdateringer).toEqual([]);
    expect(mock.ikkeMockedeKall).toEqual([]);
  });
}
