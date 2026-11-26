import { test, expect } from "../../../recording/fixtures";
import { EosVurderUtpekingPage } from "../../../pages/behandling/eos-vurder-utpeking.page";
import { EosVurderUtpekingMock, mockEosVurderUtpeking } from "../../../mocks/eosVurderUtpekingMock";

/**
 * E2E-tester for vurdering av utpeking (EU/EØS, mottatt A003) der Sverige er utpekt med grunnlag art. 87(8).
 *
 * Testene verifiserer at grunnlag og foreslått nytt lovvalgsland kan velges med autocomplete, og at valgene
 * sendes ved godkjenning og avvisning av utpekingen.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/eosVurderUtpekingMock.ts).
 */

const GRUNNLAG = {
  ART87_8: "Rfo. 883/2004 art.87(8)",
  ART12_1: { label: "Rfo. 883/2004 art.12(1)", kode: "FO_883_2004_ART12_1" },
};

const OVERGANGSREGEL = "Rfo. 1408/1971 artikkel 14a nr. 2";

test.describe("EU/EØS Vurdering av utpeking", () => {
  let mock: EosVurderUtpekingMock;
  let vurdering: EosVurderUtpekingPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEosVurderUtpeking(page);
    vurdering = new EosVurderUtpekingPage(page);
    await vurdering.goto(mock.url);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("godkjenner utpeking med grunnlag valgt med autocomplete", async () => {
    await vurdering.grunnlag.verifiserValgt(GRUNNLAG.ART87_8);

    await vurdering.grunnlag.velgMedAutocomplete(GRUNNLAG.ART12_1.label, "Rfo. 883/2004 art.12");
    await vurdering.velgVurdering("Godkjenn");
    await vurdering.verifiserKanFortsette();
    await vurdering.bekreftOgFortsett();
    await vurdering.godkjennUtpeking();

    await expect
      .poll(() => mock.godkjennKall)
      .toEqual([expect.objectContaining({ lovvalgsbestemmelse: GRUNNLAG.ART12_1.kode })]);
  });

  test("avviser utpeking og foreslår nytt lovvalgsland valgt med autocomplete", async () => {
    await vurdering.kryssAvOvergangsregler([OVERGANGSREGEL]);
    await vurdering.velgVurdering("Ikke godkjenn");
    await vurdering.bekreftOgFortsett();

    await vurdering.fyllUtAvvisning("Not approved", false);
    await vurdering.nyttLovvalgsland.velgMedAutocomplete("Danmark (DK)", "Dan");
    await vurdering.avsluttOgSendSed();

    await expect
      .poll(() => mock.avvisKall)
      .toEqual([
        {
          begrunnelseUtenlandskMyndighet: "Not approved",
          vilSendeAnmodningOmMerInformasjon: false,
          nyttLovvalgsland: "DK",
          fritekst: null,
        },
      ]);
  });

  test("avvisning krever begrunnelse og svar på anmodning om mer informasjon", async () => {
    await vurdering.kryssAvOvergangsregler([OVERGANGSREGEL]);
    await vurdering.velgVurdering("Ikke godkjenn");
    await vurdering.bekreftOgFortsett();

    await vurdering.verifiserKanSendeSed(false);
    await vurdering.forhåndsvisSed();
    await vurdering.verifiserAvvisningFeilmeldinger([
      "Oppgi en begrunnelse",
      "Velg om anmodning om mer informasjon vil bli sendt",
    ]);

    await vurdering.fyllUtAvvisning("Not approved", true);
    await vurdering.skrivYtterligereInformasjon("More information");
    await vurdering.verifiserKanSendeSed(true);
    await vurdering.avsluttOgSendSed();

    await expect
      .poll(() => mock.avvisKall)
      .toEqual([
        {
          begrunnelseUtenlandskMyndighet: "Not approved",
          vilSendeAnmodningOmMerInformasjon: true,
          nyttLovvalgsland: null,
          fritekst: "More information",
        },
      ]);
  });
});
