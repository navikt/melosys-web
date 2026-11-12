import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { avklartfakta, EuEosArtikkel13Mock, LagretKall, mockEuEosArtikkel13 } from "../../../mocks/euEosArtikkel13Mock";

/**
 * E2E-test for EU/EØS Arbeid i flere land med norsk lovvalg etter artikkel 13 når forskuddsfakturering er på
 * (toggle melosys.artikkel_13.forskuddsfakturering = true).
 *
 * Lovvalgsperioden velges i periodesteget, trygdeavgift beregnes i eget steg, og vedtakssteget viser ikke perioden.
 * Ved utpek land og for vedtak fattet før endringen (innsyn) er flyten som før.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArtikkel13Mock.ts).
 */

const STEG = {
  INNGANG: "Kontroller inngangsvilkår",
  BOSTED: "Vurder bosted («sentrum for livsinteresser»)",
  VIRKSOMHET: "Virksomhet",
  ARBEIDSLAND: "Vurder arbeidsland",
  YRKESAKTIVITET: "Yrkesaktivitet",
  ARBEIDSMONSTER: "Arbeidsmønster",
  PERIODE: "Lovvalgsbestemmelse og -periode",
  TRYGDEAVGIFT: "Trygdeavgift",
  VEDTAK: "Omfattet av norsk lovgivning etter artikkel 13 nr. 1 bokstav a",
};
const BEGRUNNELSE = "Begrunnelse for vedtak";
const FAKTURAINFORMASJON = "Fakturainformasjon";
const STEGLISTE_FØR_LOVVALG = [
  "Inngang",
  "Bosted",
  "Virksomhet",
  "Vurder arbeidsland",
  "Yrkes-aktivitet",
  "Arbeids\u00ADmønster",
];

const sisteKall = (mock: EuEosArtikkel13Mock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Arbeid i flere land, artikkel 13 - med forskuddsfakturering", () => {
  let mock: EuEosArtikkel13Mock;
  let flereLandPage: EosArbeidFlereLandPage;

  const åpne = async (page: Page, valg: Partial<Parameters<typeof mockEuEosArtikkel13>[1]> = {}) => {
    mock = await mockEuEosArtikkel13(page, { forskuddsfakturering: true, ...valg });
    flereLandPage = new EosArbeidFlereLandPage(page);
    await flereLandPage.goto(mock.url);
    await flereLandPage.verifiserStegTittel(STEG.INNGANG);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal velge periode, beregne trygdeavgift og fatte vedtak ved norsk lovvalg", async ({ page }) => {
    await åpne(page);
    const { behandlingID } = mock;
    await flereLandPage.verifiserMenypunkt(FAKTURAINFORMASJON, false);

    await flereLandPage.bekreftOgFortsett(STEG.BOSTED);
    await flereLandPage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSLAND);
    await flereLandPage.bekreftOgFortsett(STEG.YRKESAKTIVITET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSMONSTER);

    await flereLandPage.velgAktivitetINorge("25% eller mer");
    await flereLandPage.bekreftOgFortsett(STEG.PERIODE);
    await flereLandPage.verifiserTekst("Rfo. 883/2004 art.13(1)(a)");
    await flereLandPage.verifiserTekst("01.10.2027 - 31.10.2027");

    await flereLandPage.bekreftOgFortsett(STEG.TRYGDEAVGIFT);
    await flereLandPage.leggInnArbeidsinntektIkkeSkattepliktig("50000");
    await flereLandPage.verifiserBeregnetAvgift("01.10.2027 - 31.10.2027 Full dekning Arbeidsinntekt 7.6 3800 nkr");

    await flereLandPage.bekreftOgFortsett(STEG.VEDTAK);
    await flereLandPage.verifiserStegliste([...STEGLISTE_FØR_LOVVALG, "Periode", "Trygdeavgift", "Vedtak"]);
    await flereLandPage.verifiserMenypunkt(FAKTURAINFORMASJON, true);
    await flereLandPage.verifiserIkkeTekst("Lovvalgsperiode");
    await flereLandPage.verifiserIkkeTekst("Lovvalget innvilges for en kortere periode");

    await flereLandPage.skrivBegrunnelse(BEGRUNNELSE);
    await flereLandPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/lovvalgsperioder/${behandlingID}`)?.body).toEqual([
      expect.objectContaining({
        fomDato: "2027-10-01",
        tomDato: "2027-10-31",
        lovvalgsbestemmelse: "FO_883_2004_ART13_1A",
        lovvalgsland: "NO",
        trygdeDekning: "FULL_DEKNING_EOSFO",
        medlemskapstype: "PLIKTIG",
        innvilgelsesResultat: "INNVILGET",
      }),
    ]);
    expect(sisteKall(mock, "PUT", `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`)?.body).toEqual({
      skatteforholdsperioder: [{ fomDato: "2027-10-01", tomDato: "2027-10-31", skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
      inntektskilder: [
        {
          type: "ARBEIDSINNTEKT",
          arbeidsgiversavgiftBetales: false,
          avgiftspliktigInntekt: "50000",
          fomDato: "2027-10-01",
          tomDato: "2027-10-31",
          erMaanedsbelop: true,
        },
      ],
    });
    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FORELOEPIG_FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      fritekstSed: null,
      mottakerinstitusjoner: [],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal gå rett til utpek land uten periode, trygdeavgift og fakturainformasjon", async ({ page }) => {
    await åpne(page, {
      ekstraAvklartefakta: [
        avklartfakta("YRKESAKTIVITET", "TJENESTEPERSON_NORSK_STATSFORVANTLING"),
        avklartfakta("OFFENTLIG_ARBEID_ANTALL_LAND", "ANNET_LAND_OG_ANNEN_VIRKSOMHET"),
      ],
    });

    await flereLandPage.bekreftOgFortsett(STEG.BOSTED);
    await flereLandPage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSLAND);
    await flereLandPage.bekreftOgFortsett(STEG.YRKESAKTIVITET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSMONSTER);
    await flereLandPage.bekreftOgFortsett("Utpek land etter artikkel 13.4");

    await flereLandPage.verifiserStegliste([...STEGLISTE_FØR_LOVVALG, "Utpek land"]);
    await flereLandPage.verifiserMenypunkt(FAKTURAINFORMASJON, false);
    expect(mock.lagredeKall.some((kall) => kall.path.endsWith("/trygdeavgift/beregning"))).toBe(false);
  });

  test("skal vise vedtak fattet før endringen slik det ble behandlet", async ({ page }) => {
    await åpne(page, {
      ekstraAvklartefakta: [avklartfakta("AKTIVITET_I_NORGE", "OVER_25_PROSENT")],
      innsynMedVedtak: {
        lovvalgsperioder: [
          {
            periodeID: 1,
            fomDato: "2027-10-01",
            tomDato: "2027-10-31",
            lovvalgsbestemmelse: "FO_883_2004_ART13_1A",
            tilleggBestemmelse: null,
            unntakFraBestemmelse: null,
            unntakFraLovvalgsland: null,
            medlemskapsperiodeID: null,
            innvilgelsesResultat: "INNVILGET",
            lovvalgsland: "NO",
            trygdeDekning: "FULL_DEKNING_EOSFO",
            medlemskapstype: "PLIKTIG",
          },
        ],
      },
    });

    await flereLandPage.verifiserStegliste([...STEGLISTE_FØR_LOVVALG, "Vedtak"]);
    await flereLandPage.verifiserMenypunkt(FAKTURAINFORMASJON, false);

    await flereLandPage.gåTilSteg("Vedtak");
    await flereLandPage.verifiserStegTittel(STEG.VEDTAK);
    await flereLandPage.verifiserValgForKorterePeriode();
    expect(mock.lagredeKall).toEqual([]);
  });
});
