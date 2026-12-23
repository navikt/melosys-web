import { test, expect } from "../../../recording/fixtures";
import { EosArbeidKunNorgePage } from "../../../pages/behandling/eos-arbeid-kun-norge.page";
import { EosArbeidKunNorgeMock, mockEosArbeidKunNorge } from "../../../mocks/eosArbeidKunNorgeMock";

/**
 * E2E-tester for EU/EØS Arbeid kun i Norge (11.3a/13.3a) når forskuddsfakturering er slått av
 * (toggle melosys.arbeid-kun-norge.forskuddsfakturering = false).
 *
 * Bestemmelse og lovvalgsperiode velges på vedtakssteget, og det er ingen periode- eller trygdeavgiftssteg.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/eosArbeidKunNorgeMock.ts).
 */

const STEG = {
  INNGANG: "Kontroller inngangsvilkår",
  YRKESSITUASJON: "Yrkessituasjon",
  VIRKSOMHET: "Virksomhet",
  VEDTAK: "Omfattet av norsk trygdelovgivning",
};

const BESTEMMELSE_11_3_A = "Rfo. 883/2004 art.11(3)(a)";
const BEGRUNNELSE = "Begrunnelse for vedtak";

test.describe("EU/EØS Arbeid kun i Norge - uten forskuddsfakturering", () => {
  let mock: EosArbeidKunNorgeMock;
  let arbeidKunNorgePage: EosArbeidKunNorgePage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEosArbeidKunNorge(page);
    arbeidKunNorgePage = new EosArbeidKunNorgePage(page);
    await arbeidKunNorgePage.goto(mock.url);
    await arbeidKunNorgePage.verifiserStegTittel(STEG.INNGANG);
  });

  test("skal velge bestemmelse og periode på vedtakssteget og fatte vedtak", async () => {
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.YRKESSITUASJON);
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await arbeidKunNorgePage.bekreftOgFortsett(STEG.VEDTAK);

    await arbeidKunNorgePage.verifiserStegliste(["Inngang", "Yrkessituasjon", "Virksomhet", "Vedtak"]);
    await arbeidKunNorgePage.verifiserLovvalgsperiode("01.01.2027 - 31.12.2027");

    await arbeidKunNorgePage.velgLovvalgsbestemmelse(BESTEMMELSE_11_3_A);
    await arbeidKunNorgePage.skrivBegrunnelse(BEGRUNNELSE);
    await arbeidKunNorgePage.fattVedtak();

    expect(mock.postKall.find((kall) => kall.path.endsWith("/lovvalgsperioder"))?.body).toEqual({
      fomDato: "2027-01-01",
      tomDato: "2027-12-31",
      lovvalgsbestemmelse: "FO_883_2004_ART11_3A",
    });
    expect(mock.postKall.find((kall) => kall.path.endsWith("/fatt"))?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      kopiTilArbeidsgiver: false,
      vedtakstype: "FØRSTEGANGSVEDTAK",
      innledningFritekst: null,
      begrunnelseFritekst: `<div class="ql-fritekst"><p>${BEGRUNNELSE}</p></div>`,
      trygdeavgiftFritekst: null,
    });
    expect(mock.ikkeMockedeKall).toEqual([]);
  });
});
