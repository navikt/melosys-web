import { test, expect } from "../../../recording/fixtures";
import { EosArbeidKunNorgePage } from "../../../pages/behandling/eos-arbeid-kun-norge.page";
import { EosArbeidKunNorgeMock, mockEosArbeidKunNorge } from "../../../mocks/eosArbeidKunNorgeMock";

/**
 * E2E-tester for EU/EØS Arbeid kun i Norge (11.3a/13.3a) med forskuddsfakturering av trygdeavgift
 * (toggle melosys.arbeid-kun-norge.forskuddsfakturering = true).
 *
 * Bestemmelse og lovvalgsperiode velges på et eget periodesteg, trygdeavgift beregnes på et eget steg, og
 * vedtakssteget har bare begrunnelse og brev.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/eosArbeidKunNorgeMock.ts).
 */

const BESTEMMELSE_11_3_A = "Rfo. 883/2004 art.11(3)(a)";
const STEG = {
  INNGANG: "Kontroller inngangsvilkår",
  YRKESSITUASJON: "Yrkessituasjon",
  VIRKSOMHET: "Virksomhet",
  PERIODE: "Lovvalgsbestemmelse og -periode",
  TRYGDEAVGIFT: "Trygdeavgift",
  VEDTAK: "Omfattet av norsk trygdelovgivning",
};
const BEGRUNNELSE = "Begrunnelse for vedtak";
const FRITEKST_OM_TRYGDEAVGIFT = "Fritekst om trygdeavgift.";

test.describe("EU/EØS Arbeid kun i Norge - med forskuddsfakturering", () => {
  let mock: EosArbeidKunNorgeMock;
  let arbeidKunNorgePage: EosArbeidKunNorgePage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEosArbeidKunNorge(page, { forskuddsfakturering: true });
    arbeidKunNorgePage = new EosArbeidKunNorgePage(page);
    await arbeidKunNorgePage.goto(mock.url);
    await arbeidKunNorgePage.verifiserStegTittel(STEG.INNGANG);
  });

  test("skal velge periode, beregne trygdeavgift og fatte vedtak", async () => {
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.YRKESSITUASJON);
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.PERIODE);

    await arbeidKunNorgePage.verifiserLovvalgsperiode("01.01.2027 - 31.12.2027");
    await arbeidKunNorgePage.velgLovvalgsbestemmelseIPeriodesteget(BESTEMMELSE_11_3_A);
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.TRYGDEAVGIFT);

    await arbeidKunNorgePage.velgSkattepliktig(false);
    await arbeidKunNorgePage.leggInnArbeidsinntektOgVentPåBeregning("50000");
    await arbeidKunNorgePage.verifiserBeregnetAvgift(
      "01.01.2027 - 31.12.2027 Full dekning Arbeidsinntekt 7.6 3800 nkr",
    );
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.VEDTAK);

    await arbeidKunNorgePage.verifiserStegliste([
      "Inngang",
      "Yrkessituasjon",
      "Virksomhet",
      "Periode",
      "Trygdeavgift",
      "Vedtak",
    ]);
    await arbeidKunNorgePage.verifiserBrev(["Vedtak om medlemskap", "Attest A1"]);
    await arbeidKunNorgePage.skrivBegrunnelse(BEGRUNNELSE);
    await arbeidKunNorgePage.skrivFritekstOmTrygdeavgift(FRITEKST_OM_TRYGDEAVGIFT);
    await arbeidKunNorgePage.fattVedtak();

    expect(mock.postKall.find((kall) => kall.path === "/api/lovvalgsperioder/9002")?.body).toEqual([
      expect.objectContaining({
        fomDato: "2027-01-01",
        tomDato: "2027-12-31",
        lovvalgsbestemmelse: "FO_883_2004_ART11_3A",
      }),
    ]);
    expect(mock.postKall.find((kall) => kall.path.endsWith("/trygdeavgift/beregning"))?.body).toEqual({
      skatteforholdsperioder: [{ fomDato: "2027-01-01", tomDato: "2027-12-31", skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
      inntektskilder: [
        {
          type: "ARBEIDSINNTEKT",
          arbeidsgiversavgiftBetales: false,
          avgiftspliktigInntekt: "50000",
          fomDato: "2027-01-01",
          tomDato: "2027-12-31",
          erMaanedsbelop: true,
        },
      ],
    });
    expect(mock.postKall.some((kall) => kall.path.endsWith("/behandlinger/9002/lovvalgsperioder"))).toBe(false);
    expect(mock.postKall.find((kall) => kall.path.endsWith("/fatt"))?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      kopiTilArbeidsgiver: false,
      vedtakstype: "FØRSTEGANGSVEDTAK",
      innledningFritekst: null,
      begrunnelseFritekst: `<div class="ql-fritekst"><p>${BEGRUNNELSE}</p></div>`,
      trygdeavgiftFritekst: `<div class="ql-fritekst"><p>${FRITEKST_OM_TRYGDEAVGIFT}</p></div>`,
    });
    expect(mock.ikkeMockedeKall).toEqual([]);
  });
});
