import { test, expect } from "../../../recording/fixtures";
import { EosPensjonistAarsavregningPage } from "../../../pages/behandling/eos-pensjonist-aarsavregning.page";
import {
  EuEosPensjonistAarsavregningMock,
  mockEuEosPensjonistAarsavregning,
} from "../../../mocks/euEosPensjonistAarsavregningMock";

/**
 * E2E-test for årsavregning for EU/EØS pensjonist uten tidligere grunnlag. Perioden der Norge dekker helseutgifter
 * har en landvelger for bostedsland, og perioden lagres når fom, tom og bostedsland er fylt ut.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosPensjonistAarsavregningMock.ts).
 */

const ÅR = "2025";
const PERIODE = { fom: "01.01.2025", tom: "31.12.2025" };
const SVERIGE = "Sverige (SE)";

test.describe("EU/EØS pensjonist - årsavregning", () => {
  let mock: EuEosPensjonistAarsavregningMock;

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal lagre bostedsland for perioden der Norge dekker helseutgifter", async ({ page }) => {
    mock = await mockEuEosPensjonistAarsavregning(page);
    const aarsavregningPage = new EosPensjonistAarsavregningPage(page);
    await aarsavregningPage.goto(mock.url);
    await aarsavregningPage.verifiserValgtÅr(ÅR);

    await aarsavregningPage.fyllHelseutgiftperiode(1, PERIODE.fom, PERIODE.tom);
    await aarsavregningPage.bostedsland(1).velgMedAutocomplete(SVERIGE, "Sveri");

    await expect
      .poll(() => mock.lagredeKall, { message: "Perioden med bostedsland ble ikke lagret" })
      .toEqual([
        {
          method: "POST",
          path: `/api/behandlinger/${mock.behandlingID}/helseutgift-dekkes-perioder`,
          body: { fomDato: "2025-01-01", tomDato: "2025-12-31", bostedLandkode: "SE" },
        },
      ]);
    await aarsavregningPage.bostedsland(1).verifiserValgt(SVERIGE);
  });
});
