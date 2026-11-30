import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosUtsendtArbeidstakerPage } from "../../../pages/behandling/eos-utsendt-arbeidstaker.page";
import { EuEosArtikkel12Mock, LagretKall, mockEuEosArtikkel12 } from "../../../mocks/euEosArtikkel12Mock";

/**
 * E2E-test for EU/EØS Utsendt arbeidstaker ved innvilgelse etter artikkel 12.1.
 *
 * Med toggle melosys.artikkel_12.forskuddsfakturering velges perioden i periodesteget, trygdeavgift beregnes
 * i eget steg, og vedtakssteget viser ikke perioden. For vedtak fattet før endringen er flyten som før.
 * Flyten uten toggle testes i utsendt-arbeidstaker-artikkel12.spec.ts.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArtikkel12Mock.ts).
 */

const STEG = {
  VURDERING_ARBEIDSTAKER: "Vurdering arbeidstaker",
  PERIODE: "Lovvalgsbestemmelse og -periode",
  TRYGDEAVGIFT: "Trygdeavgift",
  VEDTAK: "Omfattet av norsk trygdelovgivning",
};
const STEGLISTE_TIL_VURDERING = [
  "Inngang",
  "Yrkes\u00ADsituasjon",
  "Virksomhet",
  "Yrkes-aktivitet",
  "Forutg. medl.",
  "Vesentlig virksomhet",
  "Vurdering arbeidstaker",
];
const BEGRUNNELSE = "Begrunnelse for vedtak";
const FAKTURAINFORMASJON = "Fakturainformasjon";
const ART12_1 = "Rfo. 883/2004 art.12(1)";
const KONV_ART14_1 = "Konv. EFTA Storbritannia art. 14 nr. 1 – Utsendt arbeidstaker";

const sisteKall = (mock: EuEosArtikkel12Mock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Utsendt arbeidstaker, artikkel 12 - med forskuddsfakturering", () => {
  let mock: EuEosArtikkel12Mock;
  let utsendtPage: EosUtsendtArbeidstakerPage;

  const åpne = async (page: Page, valg: Parameters<typeof mockEuEosArtikkel12>[1]) => {
    mock = await mockEuEosArtikkel12(page, valg);
    utsendtPage = new EosUtsendtArbeidstakerPage(page);
    await utsendtPage.goto(mock.url);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal velge periode, beregne trygdeavgift og fatte vedtak ved innvilgelse", async ({ page }) => {
    await åpne(page, { forskuddsfakturering: true });
    const { behandlingID } = mock;

    // Vedtakssteget vises først når trygdeavgiften er beregnet
    await utsendtPage.verifiserStegliste([...STEGLISTE_TIL_VURDERING, "Periode", "Trygdeavgift"]);
    await utsendtPage.verifiserMenypunkt(FAKTURAINFORMASJON, true);
    await utsendtPage.gåTilSteg(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.verifiserStegTittel(STEG.VURDERING_ARBEIDSTAKER);

    await utsendtPage.bekreftOgFortsett(STEG.PERIODE);
    await utsendtPage.verifiserTekst(ART12_1);
    await utsendtPage.verifiserTekst("01.08.2026 - 31.08.2026");
    await utsendtPage.forkortPeriode("15.08.2026");

    await utsendtPage.bekreftOgFortsett(STEG.TRYGDEAVGIFT);
    await utsendtPage.leggInnArbeidsinntektIkkeSkattepliktig("50000");
    await utsendtPage.verifiserBeregnetAvgift("01.08.2026 - 15.08.2026 Full dekning Arbeidsinntekt 7.6 3800 nkr");

    await utsendtPage.bekreftOgFortsett(STEG.VEDTAK);
    await utsendtPage.verifiserStegliste([...STEGLISTE_TIL_VURDERING, "Periode", "Trygdeavgift", "Vedtak"]);
    await utsendtPage.verifiserIkkeTekst("Lovvalgsperiode");
    await utsendtPage.verifiserIkkeTekst("Lovvalgsbestemmelse");

    await utsendtPage.skrivFritekst(BEGRUNNELSE);
    await utsendtPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/lovvalgsperioder/${behandlingID}`)?.body).toEqual([
      expect.objectContaining({
        fomDato: "2026-08-01",
        tomDato: "2026-08-15",
        lovvalgsbestemmelse: "FO_883_2004_ART12_1",
        lovvalgsland: "NO",
        trygdeDekning: "FULL_DEKNING_EOSFO",
        medlemskapstype: "PLIKTIG",
        innvilgelsesResultat: "INNVILGET",
      }),
    ]);
    expect(sisteKall(mock, "PUT", `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`)?.body).toEqual({
      skatteforholdsperioder: [{ fomDato: "2026-08-01", tomDato: "2026-08-15", skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
      inntektskilder: [
        {
          type: "ARBEIDSINNTEKT",
          arbeidsgiversavgiftBetales: false,
          avgiftspliktigInntekt: "50000",
          fomDato: "2026-08-01",
          tomDato: "2026-08-15",
          erMaanedsbelop: true,
        },
      ],
    });
    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toMatchObject({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal gi periode- og trygdeavgiftssteg ved innvilgelse etter Storbritannia-konvensjonen art. 14.1", async ({
    page,
  }) => {
    await åpne(page, { forskuddsfakturering: true, storbritannia: true });
    const { behandlingID } = mock;

    await utsendtPage.gåTilSteg(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.verifiserStegTittel(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.velgInnvilgelseMedBestemmelse(KONV_ART14_1);

    await utsendtPage.bekreftOgFortsett(STEG.PERIODE);
    await utsendtPage.verifiserTekst(KONV_ART14_1);

    await utsendtPage.bekreftOgFortsett(STEG.TRYGDEAVGIFT);
    await utsendtPage.leggInnArbeidsinntektIkkeSkattepliktig("50000");

    await utsendtPage.bekreftOgFortsett(STEG.VEDTAK);
    await utsendtPage.verifiserStegliste([...STEGLISTE_TIL_VURDERING, "Periode", "Trygdeavgift", "Vedtak"]);
    await utsendtPage.verifiserMenypunkt(FAKTURAINFORMASJON, true);
    await utsendtPage.verifiserIkkeTekst("Lovvalgsperiode");

    expect(sisteKall(mock, "POST", `/api/lovvalgsperioder/${behandlingID}`)?.body).toEqual([
      expect.objectContaining({
        fomDato: "2026-08-01",
        tomDato: "2026-08-31",
        lovvalgsbestemmelse: "KONV_EFTA_STORBRITANNIA_ART14_1",
        lovvalgsland: "NO",
        trygdeDekning: "FULL_DEKNING_EOSFO",
        medlemskapstype: "PLIKTIG",
      }),
    ]);
  });

  test("skal vise vedtak fattet før endringen slik det ble behandlet", async ({ page }) => {
    await åpne(page, { forskuddsfakturering: true, innsynMedVedtak: { endretDato: "2026-10-20T09:56:58Z" } });

    await utsendtPage.verifiserStegliste([...STEGLISTE_TIL_VURDERING, "Vedtak"]);
    await utsendtPage.verifiserMenypunkt(FAKTURAINFORMASJON, false);

    await utsendtPage.gåTilSteg("Vedtak");
    await utsendtPage.verifiserStegTittel(STEG.VEDTAK);
    await utsendtPage.verifiserTekst("Lovvalgsperiode");
    expect(mock.lagredeKall).toEqual([]);
  });
});
