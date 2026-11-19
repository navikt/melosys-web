import { test, expect } from "../../../recording/fixtures";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { EuEosArbeidFlereLandMock, mockEuEosArbeidFlereLand } from "../../../mocks/euEosArbeidFlereLandMock";

/**
 * E2E-test for steget «Bosted» i en EU/EØS-behandling «Arbeid i flere land».
 *
 * Bostedsland var tidligere et tekstfelt med datalist og er byttet til Aksel Combobox med autocomplete.
 * Testen verifiserer at valgt land og begrunnelse sendes i POST /api/avklartefakta/{id}.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArbeidFlereLandMock.ts).
 */

const STEG = {
  INNGANG: "Kontroller inngangsvilkår",
  BOSTED: "Vurder bosted («sentrum for livsinteresser»)",
  VIDERESENDING: "Videresending av søknad",
};

const BEGRUNNELSE = { label: "Familien bor ikke i Norge", kode: "FAMILIE_BOR_IKKE_I_NORGE" };

test.describe("EU/EØS Arbeid i flere land - Bosted", () => {
  let mock: EuEosArbeidFlereLandMock;
  let behandling: EosArbeidFlereLandPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEuEosArbeidFlereLand(page);
    behandling = new EosArbeidFlereLandPage(page);
    await behandling.goto(mock.url);
    await behandling.verifiserStegTittel(STEG.INNGANG);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("lagrer bostedsland valgt med autocomplete", async () => {
    await behandling.bekreftOgFortsett(STEG.BOSTED);

    await behandling.velgBostedAnnetLand();
    await behandling.bostedsland.velgMedAutocomplete("Sverige (SE)", "Sver");
    await behandling.kryssAvBegrunnelse(BEGRUNNELSE.label);
    await behandling.bekreftOgFortsett(STEG.VIDERESENDING);

    await expect
      .poll(() => mock.avklartefaktaLagringer.at(-1), { message: "Siste lagring av avklarte fakta" })
      .toEqual([
        expect.objectContaining({
          avklartefaktaKode: "BOSTEDSLAND",
          fakta: ["SE"],
          begrunnelseKoder: [BEGRUNNELSE.kode],
        }),
      ]);
  });
});
