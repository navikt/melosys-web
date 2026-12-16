import { test, expect } from "../../../recording/fixtures";
import { EosVurderUtpekingPage } from "../../../pages/behandling/eos-vurder-utpeking.page";
import { EosVurderUtpekingMock, mockEosVurderUtpeking } from "../../../mocks/eosVurderUtpekingMock";

/**
 * E2E-tester for vurdering av utpeking (EU/EØS, mottatt A003) der Sverige er utpekt med grunnlag art. 87(8).
 *
 * Testene verifiserer at grunnlag, lovvalgsperiode og foreslått nytt lovvalgsland sendes ved godkjenning og
 * avvisning av utpekingen, at lovvalgsperioden lagres ved godkjenning og tømmes ved avvisning, at ugyldig
 * periode hindrer videre behandling, og at «Godkjenn» er forhåndsvalgt og låst når BUC-en er lukket.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/eosVurderUtpekingMock.ts).
 */

const GRUNNLAG = {
  ART87_8: "Rfo. 883/2004 art.87(8)",
  ART12_1: { label: "Rfo. 883/2004 art.12(1)", kode: "FO_883_2004_ART12_1" },
};

const OVERGANGSREGEL = "Rfo. 1408/1971 artikkel 14a nr. 2";

const SED_PERIODE = { fom: "21.10.2026", tom: "21.10.2027" };

const lovvalgsperiode = (fomDato: string, tomDato: string, lovvalgsbestemmelse: string) => ({
  fomDato,
  tomDato,
  lovvalgsbestemmelse,
  medlemskapsperiodeID: null,
  tilleggBestemmelse: null,
  unntakFraBestemmelse: null,
  unntakFraLovvalgsland: null,
  innvilgelsesResultat: "INNVILGET",
  lovvalgsland: "SE",
  trygdeDekning: "UTEN_DEKNING",
  medlemskapstype: "UNNTATT",
});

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

  const lagredeLovvalgsperioder = () =>
    mock.lagredeKall.filter((kall) => kall.path === `/api/lovvalgsperioder/${mock.behandlingID}`).map((k) => k.body);

  test("viser lovvalgsland og periode fra SED", async () => {
    await vurdering.verifiserLovvalgsland("Sverige");
    await vurdering.verifiserLovvalgsperiode(SED_PERIODE.fom, SED_PERIODE.tom);
  });

  test("godkjenner utpeking med grunnlag valgt med autocomplete", async () => {
    await vurdering.grunnlag.verifiserValgt(GRUNNLAG.ART87_8);

    await vurdering.grunnlag.velgMedAutocomplete(GRUNNLAG.ART12_1.label, "Rfo. 883/2004 art.12");
    await vurdering.velgVurdering("Godkjenn");
    await vurdering.verifiserKanFortsette();
    await vurdering.bekreftOgFortsett();
    await vurdering.godkjennUtpeking();

    await expect
      .poll(() => lagredeLovvalgsperioder().at(-1))
      .toEqual([lovvalgsperiode("2026-10-21", "2027-10-21", GRUNNLAG.ART12_1.kode)]);
    await expect
      .poll(() => mock.godkjennKall)
      .toEqual([
        {
          varsleUtland: false,
          fritekst: null,
          endretPeriode: { fom: "2026-10-21", tom: "2027-10-21" },
          lovvalgsbestemmelse: GRUNNLAG.ART12_1.kode,
        },
      ]);
  });

  test("godkjenner utpeking med endret lovvalgsperiode", async () => {
    await vurdering.grunnlag.velgMedAutocomplete(GRUNNLAG.ART12_1.label, "Rfo. 883/2004 art.12");
    await vurdering.settLovvalgsperiode({ fom: "01.01.2027", tom: "31.12.2027" });
    await vurdering.velgVurdering("Godkjenn");
    await vurdering.bekreftOgFortsett();
    await vurdering.godkjennUtpeking();

    await expect
      .poll(() => lagredeLovvalgsperioder().at(-1))
      .toEqual([lovvalgsperiode("2027-01-01", "2027-12-31", GRUNNLAG.ART12_1.kode)]);
    await expect
      .poll(() => mock.godkjennKall)
      .toEqual([
        {
          varsleUtland: false,
          fritekst: null,
          endretPeriode: { fom: "2027-01-01", tom: "2027-12-31" },
          lovvalgsbestemmelse: GRUNNLAG.ART12_1.kode,
        },
      ]);
  });

  test("krever gyldig lovvalgsperiode og en vurdering for å fortsette", async () => {
    await vurdering.kryssAvOvergangsregler([OVERGANGSREGEL]);
    await vurdering.verifiserKanIkkeFortsette();

    await vurdering.velgVurdering("Godkjenn");
    await vurdering.verifiserKanFortsette();

    await vurdering.settLovvalgsperiode({ tom: "01.01.2026" });
    await vurdering.verifiserKanIkkeFortsette();

    await vurdering.settLovvalgsperiode({ tom: "31.12.2027" });
    await vurdering.verifiserKanFortsette();

    await vurdering.settLovvalgsperiode({ fom: "" });
    await vurdering.verifiserKanIkkeFortsette();

    await vurdering.settLovvalgsperiode({ fom: "01.01.2027" });
    await vurdering.velgVurdering("Ikke godkjenn");
    await vurdering.verifiserKanFortsette();

    await vurdering.settLovvalgsperiode({ tom: "" });
    await vurdering.verifiserKanIkkeFortsette();
  });

  test("oppdaterer feilmeldingen for «Til og med» når «Fra og med» endres", async () => {
    await vurdering.kryssAvOvergangsregler([OVERGANGSREGEL]);
    await vurdering.velgVurdering("Godkjenn");
    await vurdering.verifiserKanFortsette();

    await vurdering.settLovvalgsperiode({ fom: "01.01.2028" });
    await vurdering.verifiserPeriodeFeilmelding("Tidligere enn f.o.m.-dato", true);
    await vurdering.verifiserKanIkkeFortsette();

    await vurdering.settLovvalgsperiode({ fom: "01.01.2027" });
    await vurdering.verifiserPeriodeFeilmelding("Tidligere enn f.o.m.-dato", false);
    await vurdering.verifiserKanFortsette();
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
    expect(lagredeLovvalgsperioder(), "Avvist utpeking skal ikke lagre lovvalgsperiode").toEqual([]);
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

test.describe("EU/EØS Vurdering av utpeking - lukket BUC", () => {
  test("forhåndsvelger og låser «Godkjenn» når BUC-en er lukket", async ({ page }) => {
    const mock = await mockEosVurderUtpeking(page, { bucLukket: true });
    const vurdering = new EosVurderUtpekingPage(page);
    await vurdering.goto(mock.url);

    await vurdering.verifiserBucLukket();
    await vurdering.verifiserValgtVurdering("Godkjenn");
    await page.locator(".stegFane--aktiv").getByRole("radio", { name: "Ikke godkjenn", exact: true }).click();
    await vurdering.verifiserValgtVurdering("Godkjenn");

    await vurdering.kryssAvOvergangsregler([OVERGANGSREGEL]);
    await vurdering.bekreftOgFortsett();
    await vurdering.godkjennUtpeking();

    await expect
      .poll(() => mock.godkjennKall)
      .toEqual([
        {
          varsleUtland: false,
          fritekst: null,
          endretPeriode: { fom: "2026-10-21", tom: "2027-10-21" },
          lovvalgsbestemmelse: "FO_883_2004_ART87_8",
        },
      ]);
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });
});
