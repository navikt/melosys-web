import { test, expect } from "../../../recording/fixtures";
import { EosUtsendtArbeidstakerPage } from "../../../pages/behandling/eos-utsendt-arbeidstaker.page";
import { EuEosArtikkel12Mock, LagretKall, mockEuEosArtikkel12 } from "../../../mocks/euEosArtikkel12Mock";

/**
 * E2E-test for EU/EØS Utsendt arbeidstaker ved innvilgelse etter artikkel 12.1 når forskuddsfakturering er av
 * (toggle melosys.artikkel_12.forskuddsfakturering = false).
 *
 * Det er ingen periode- eller trygdeavgiftssteg, og lovvalgsperioden vises på vedtakssteget.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArtikkel12Mock.ts).
 */

const STEG = {
  VURDERING_ARBEIDSTAKER: "Vurdering arbeidstaker",
  VEDTAK: "Omfattet av norsk trygdelovgivning",
};
const BEGRUNNELSE = "Begrunnelse for vedtak";

const sisteKall = (mock: EuEosArtikkel12Mock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Utsendt arbeidstaker, artikkel 12 - uten forskuddsfakturering", () => {
  let mock: EuEosArtikkel12Mock;
  let utsendtPage: EosUtsendtArbeidstakerPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEuEosArtikkel12(page, { forskuddsfakturering: false });
    utsendtPage = new EosUtsendtArbeidstakerPage(page);
    await utsendtPage.goto(mock.url);
  });

  test("skal gå rett til vedtak med lovvalgsperiode ved innvilgelse", async () => {
    const { behandlingID } = mock;

    await utsendtPage.gåTilSteg(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.verifiserStegTittel(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.bekreftOgFortsett(STEG.VEDTAK);
    await utsendtPage.verifiserStegliste([
      "Inngang",
      "Yrkes\u00ADsituasjon",
      "Virksomhet",
      "Yrkes-aktivitet",
      "Forutg. medl.",
      "Vesentlig virksomhet",
      "Vurdering arbeidstaker",
      "Vedtak",
    ]);
    await utsendtPage.verifiserMenypunkt("Fakturainformasjon", false);
    await utsendtPage.verifiserTekst("Lovvalgsperiode");
    await utsendtPage.verifiserTekst("Lovvalgsbestemmelse");
    await utsendtPage.verifiserTekst("01.08.2026");
    await utsendtPage.verifiserTekst("31.08.2026");

    await utsendtPage.skrivFritekst(BEGRUNNELSE);
    await utsendtPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/lovvalgsperioder/${behandlingID}`)?.body).toEqual([
      expect.objectContaining({
        fomDato: "2026-08-01",
        tomDato: "2026-08-31",
        lovvalgsbestemmelse: "FO_883_2004_ART12_1",
        lovvalgsland: "NO",
        trygdeDekning: "FULL_DEKNING_EOSFO",
        medlemskapstype: "PLIKTIG",
        innvilgelsesResultat: "INNVILGET",
      }),
    ]);
    expect(mock.lagredeKall.some((kall) => kall.path.endsWith("/trygdeavgift/beregning"))).toBe(false);
    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toMatchObject({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
    expect(mock.ikkeMockedeKall).toEqual([]);
  });
});
