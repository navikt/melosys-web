import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosAnmodningUnntakVedtakPage } from "../../../pages/behandling/eos-anmodning-unntak-vedtak.page";
import {
  EuEosAnmodningUnntakSvarMock,
  LagretKall,
  mockEuEosAnmodningUnntakSvar,
} from "../../../mocks/euEosAnmodningUnntakSvarMock";

/**
 * E2E-test for forskuddsfakturering etter svar på anmodning om unntak (artikkel 16.1), i EU/EØS Utsendt
 * arbeidstaker / skip / direkte til artikkel 16.
 *
 * Har saksbehandler valgt at trygdeavgift skal beregnes, og svaret er innvilgelse, velges perioden i periodesteget
 * og trygdeavgiften beregnes før vedtak. Vedtakssteget viser perioden, men den kan ikke forkortes der.
 * Uten valget er flyten som før. Flyten uten toggle testes i anmodning-unntak-vedtak.spec.ts.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosAnmodningUnntakSvarMock.ts).
 */

const STEGLISTE_TIL_SVAR = [
  "Inngang",
  "Yrkes\u00ADsituasjon",
  "Virksomhet",
  "Anmodning om unntak",
  "Svar på anmodning",
];
const VEDTAK = "Vedtak unntaks\u00ADbestemmelse";
const STEG = {
  ANMODNING: "Anmodning om unntak",
  SVAR: "Svar på anmodning",
  PERIODE: "Lovvalgsbestemmelse og -periode",
  TRYGDEAVGIFT: "Trygdeavgift",
  VEDTAK: "Omfattet av norsk trygdelovgivning",
};
const FAKTURAINFORMASJON = "Fakturainformasjon";
const KORTERE_PERIODE = "Lovvalget innvilges for en kortere periode";
const FRITEKST = "Begrunnelse for vedtak";

const sisteKall = (mock: EuEosAnmodningUnntakSvarMock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS anmodning om unntak - med forskuddsfakturering", () => {
  let mock: EuEosAnmodningUnntakSvarMock;
  let behandlingPage: EosAnmodningUnntakVedtakPage;

  const åpne = async (page: Page, valg: Parameters<typeof mockEuEosAnmodningUnntakSvar>[1]) => {
    mock = await mockEuEosAnmodningUnntakSvar(page, { forskuddsfakturering: true, ...valg });
    behandlingPage = new EosAnmodningUnntakVedtakPage(page);
    await behandlingPage.goto(mock.url);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal velge periode, beregne trygdeavgift og fatte vedtak når trygdeavgift skal beregnes", async ({ page }) => {
    await åpne(page, { skalBeregneTrygdeavgift: true });
    const { behandlingID } = mock;

    // Vedtakssteget vises først når trygdeavgiften er beregnet
    await behandlingPage.verifiserStegliste([...STEGLISTE_TIL_SVAR, "Periode", "Trygdeavgift"]);
    await behandlingPage.verifiserMenypunkt(FAKTURAINFORMASJON, true);

    await behandlingPage.gåTilSteg(STEG.ANMODNING);
    await expect(page.locator(".stegFane--aktiv").getByRole("radio", { name: "Ja" })).toBeChecked();

    await behandlingPage.gåTilSteg(STEG.SVAR);
    await behandlingPage.verifiserStegTittel("Svar på anmodning om unntak");

    await behandlingPage.bekreftOgFortsett(STEG.PERIODE);
    await behandlingPage.verifiserTekst("01.01.2027 - 31.12.2027");
    await behandlingPage.forkortPeriode(KORTERE_PERIODE, "30.06.2027");

    await behandlingPage.bekreftOgFortsett(STEG.TRYGDEAVGIFT);
    await behandlingPage.leggInnArbeidsinntektIkkeSkattepliktig("50000");
    await behandlingPage.verifiserBeregnetAvgift("01.01.2027 - 30.06.2027 Full dekning Arbeidsinntekt 7.6 3800 nkr");

    await behandlingPage.bekreftOgFortsett(STEG.VEDTAK);
    await behandlingPage.verifiserStegliste([...STEGLISTE_TIL_SVAR, "Periode", "Trygdeavgift", VEDTAK]);
    await behandlingPage.verifiserTekst("01.01.2027");
    await behandlingPage.verifiserTekst("30.06.2027");
    await expect(page.locator(".stegFane--aktiv").getByRole("checkbox", { name: KORTERE_PERIODE })).toHaveCount(0);

    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/lovvalgsperioder/${behandlingID}`)?.body).toEqual([
      expect.objectContaining({
        fomDato: "2027-01-01",
        tomDato: "2027-06-30",
        lovvalgsbestemmelse: "FO_883_2004_ART16_1",
        innvilgelsesResultat: "INNVILGET",
        lovvalgsland: "NO",
      }),
    ]);
    expect(sisteKall(mock, "PUT", `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`)?.body).toMatchObject({
      skatteforholdsperioder: [{ fomDato: "2027-01-01", tomDato: "2027-06-30", skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
    });
    // Vedtakssteget skal ikke endre perioden som trygdeavgiften er beregnet for
    const lagredePerioder = mock.lagredeKall
      .filter((kall) => kall.path === `/api/lovvalgsperioder/${behandlingID}`)
      .flatMap((kall) => kall.body as { fomDato: string; tomDato: string }[])
      .map(({ fomDato, tomDato }) => `${fomDato} - ${tomDato}`);
    expect(new Set(lagredePerioder), "Lovvalgsperioden er endret etter periodesteget").toEqual(
      new Set(["2027-01-01 - 2027-06-30"]),
    );
    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toMatchObject({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: FRITEKST,
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal gå rett til vedtak når trygdeavgift ikke skal beregnes", async ({ page }) => {
    await åpne(page, { skalBeregneTrygdeavgift: false });

    await behandlingPage.verifiserStegliste([...STEGLISTE_TIL_SVAR, VEDTAK]);
    await behandlingPage.verifiserMenypunkt(FAKTURAINFORMASJON, false);

    await behandlingPage.gåTilSteg(STEG.ANMODNING);
    await expect(page.locator(".stegFane--aktiv").getByRole("radio", { name: "Nei" })).toBeChecked();

    await behandlingPage.gåTilSteg("Vedtak unntaks");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await expect(page.locator(".stegFane--aktiv").getByRole("checkbox", { name: KORTERE_PERIODE })).toBeVisible();
  });

  test("skal gå rett til vedtak ved avslag selv om trygdeavgift skal beregnes", async ({ page }) => {
    await åpne(page, { skalBeregneTrygdeavgift: true, svarType: "AVSLAG" });

    await behandlingPage.verifiserStegliste([...STEGLISTE_TIL_SVAR, VEDTAK]);
    await behandlingPage.verifiserMenypunkt(FAKTURAINFORMASJON, false);
  });
});
