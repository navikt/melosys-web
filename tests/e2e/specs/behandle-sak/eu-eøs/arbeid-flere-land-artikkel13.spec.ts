import { test, expect } from "../../../recording/fixtures";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { EuEosArtikkel13Mock, mockEuEosArtikkel13 } from "../../../mocks/euEosArtikkel13Mock";

/**
 * E2E-test for EU/EØS Arbeid i flere land med norsk lovvalg etter artikkel 13 når forskuddsfakturering er av
 * (toggle melosys.artikkel_13.forskuddsfakturering = false).
 *
 * Det er ingen periode- eller trygdeavgiftssteg, og lovvalgsperioden vises på vedtakssteget.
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
  VEDTAK: "Omfattet av norsk lovgivning etter artikkel 13 nr. 1 bokstav a",
};
const BEGRUNNELSE = "Begrunnelse for vedtak";

test.describe("EU/EØS Arbeid i flere land, artikkel 13 - uten forskuddsfakturering", () => {
  let mock: EuEosArtikkel13Mock;
  let flereLandPage: EosArbeidFlereLandPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEuEosArtikkel13(page, { forskuddsfakturering: false });
    flereLandPage = new EosArbeidFlereLandPage(page);
    await flereLandPage.goto(mock.url);
    await flereLandPage.verifiserStegTittel(STEG.INNGANG);
  });

  test("skal gå rett til vedtak med lovvalgsperiode ved norsk lovvalg", async () => {
    const { behandlingID } = mock;

    await flereLandPage.bekreftOgFortsett(STEG.BOSTED);
    await flereLandPage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSLAND);
    await flereLandPage.bekreftOgFortsett(STEG.YRKESAKTIVITET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSMONSTER);

    await flereLandPage.velgAktivitetINorge("25% eller mer");
    await flereLandPage.bekreftOgFortsett(STEG.VEDTAK);
    await flereLandPage.verifiserStegliste([
      "Inngang",
      "Bosted",
      "Virksomhet",
      "Vurder arbeidsland",
      "Yrkes-aktivitet",
      "Arbeids\u00ADmønster",
      "Vedtak",
    ]);
    await flereLandPage.verifiserTekst("Lovvalgsperiode");
    await flereLandPage.verifiserTekst("01.10.2027 - 31.10.2027");

    await flereLandPage.skrivBegrunnelse(BEGRUNNELSE);
    await flereLandPage.fattVedtak();

    expect(
      mock.lagredeKall
        .filter((kall) => kall.method === "POST" && kall.path === `/api/lovvalgsperioder/${behandlingID}`)
        .at(-1)?.body,
    ).toEqual([
      expect.objectContaining({
        fomDato: "2027-10-01",
        tomDato: "2027-10-31",
        lovvalgsbestemmelse: "FO_883_2004_ART13_1A",
        lovvalgsland: "NO",
        trygdeDekning: "FULL_DEKNING_EOSFO",
        medlemskapstype: "PLIKTIG",
      }),
    ]);
    expect(mock.lagredeKall.some((kall) => kall.path.endsWith("/trygdeavgift/beregning"))).toBe(false);
    expect(mock.lagredeKall.find((kall) => kall.path === `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FORELOEPIG_FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      fritekstSed: null,
      mottakerinstitusjoner: [],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
    expect(mock.ikkeMockedeKall).toEqual([]);
  });
});
