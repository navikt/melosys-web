import { Page } from "@playwright/test";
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
const FRITEKST_SED = "Informasjon til Estland";
const MOTTAKERINSTITUSJONER = [
  { id: "EE:1001", navn: "Eesti Haigekassa" },
  { id: "EE:1002", navn: "Sotsiaalkindlustusamet" },
];
const STEGLISTE = [
  "Inngang",
  "Yrkes\u00ADsituasjon",
  "Virksomhet",
  "Yrkes-aktivitet",
  "Forutg. medl.",
  "Vesentlig virksomhet",
  "Vurdering arbeidstaker",
  "Vedtak",
];
const DOKUMENT = {
  INNVILGELSE: "Innvilgelse yrkesaktiv",
  ORIENTERING: "Orientering til arbeidsgiver om vedtak",
  A009: "SED A009",
};
const NYE_OPPLYSNINGER = "Det er mottatt nye opplysninger i saken";

const sisteKall = (mock: EuEosArtikkel12Mock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Utsendt arbeidstaker, artikkel 12 - uten forskuddsfakturering", () => {
  let mock: EuEosArtikkel12Mock;
  let utsendtPage: EosUtsendtArbeidstakerPage;

  const åpneVedtak = async (
    page: Page,
    valg: Omit<Parameters<typeof mockEuEosArtikkel12>[1], "forskuddsfakturering"> = {},
  ) => {
    mock = await mockEuEosArtikkel12(page, { forskuddsfakturering: false, ...valg });
    utsendtPage = new EosUtsendtArbeidstakerPage(page);
    await utsendtPage.goto(mock.url);
    await utsendtPage.gåTilSteg(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.verifiserStegTittel(STEG.VURDERING_ARBEIDSTAKER);
    await utsendtPage.bekreftOgFortsett(STEG.VEDTAK);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal gå rett til vedtak med lovvalgsperiode ved innvilgelse", async ({ page }) => {
    await åpneVedtak(page);
    const { behandlingID } = mock;

    await utsendtPage.verifiserStegliste(STEGLISTE);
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
  });

  test("skal kreve mottakerinstitusjon og ta med SED og orienteringsbrev i forhåndsvisning og vedtak", async ({
    page,
  }) => {
    await åpneVedtak(page, { mottakerinstitusjoner: MOTTAKERINSTITUSJONER });
    const { behandlingID } = mock;

    await utsendtPage.verifiserKanFatteVedtak(false);
    await utsendtPage.verifiserIngenDokumenter();

    await utsendtPage.velgMottakerinstitusjon("Sotsiaalkindlustusamet");
    await utsendtPage.verifiserDokumenter([DOKUMENT.INNVILGELSE, DOKUMENT.A009]);
    await utsendtPage.velgOrienteringsbrevTilArbeidsgiver();
    await utsendtPage.verifiserDokumenter([DOKUMENT.INNVILGELSE, DOKUMENT.ORIENTERING, DOKUMENT.A009]);

    await utsendtPage.skrivFritekst(BEGRUNNELSE);
    await utsendtPage.skrivTekst("Ytterligere informasjon til SED (valgfri)", FRITEKST_SED);
    await utsendtPage.forhåndsvis(DOKUMENT.INNVILGELSE);
    await expect
      .poll(() => sisteKall(mock, "POST", `/api/dokumenter/v2/pdf/brev/utkast/${behandlingID}`)?.body, {
        message: "Forhåndsvisning av vedtaksbrevet skal ha begrunnelsen",
      })
      .toMatchObject({ produserbardokument: "INNVILGELSE_YRKESAKTIV", begrunnelseFritekst: BEGRUNNELSE });
    // Med redux-form bygger Stegvelger dokumentlisten på nytt først 300 ms etter at skjemaet er endret
    await expect(async () => {
      await utsendtPage.forhåndsvis(DOKUMENT.A009);
      await expect
        .poll(() => sisteKall(mock, "POST", `/api/behandlinger/${behandlingID}/sed/A009/utkast`)?.body, {
          message: "Forhåndsvisning av A009 skal ha fritekst til SED",
          timeout: 1000,
        })
        .toMatchObject({ fritekst: FRITEKST_SED });
    }).toPass();

    await utsendtPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      vedtakstype: "FØRSTEGANGSVEDTAK",
      fritekst: BEGRUNNELSE,
      begrunnelseFritekst: BEGRUNNELSE,
      fritekstSed: FRITEKST_SED,
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: ["EE:1002"],
    });
  });

  test("skal kreve grunn for nytt vedtak ved ny vurdering", async ({ page }) => {
    await åpneVedtak(page, { nyVurdering: true });
    const { behandlingID } = mock;

    await utsendtPage.skrivFritekst(BEGRUNNELSE);
    await utsendtPage.verifiserKanFatteVedtak(false);

    await utsendtPage.velgGrunnForNyttVedtak(NYE_OPPLYSNINGER);
    await utsendtPage.forhåndsvis(DOKUMENT.INNVILGELSE);
    await expect
      .poll(() => sisteKall(mock, "POST", `/api/dokumenter/v2/pdf/brev/utkast/${behandlingID}`)?.body, {
        message: "Forhåndsvisning av vedtaksbrevet skal ha grunnen for nytt vedtak",
      })
      .toMatchObject({ nyVurderingBakgrunn: "NYE_OPPLYSNINGER", begrunnelseFritekst: BEGRUNNELSE });

    await utsendtPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toMatchObject({
      vedtakstype: "FØRSTEGANGSVEDTAK",
      fritekst: BEGRUNNELSE,
      nyVurderingBakgrunn: "NYE_OPPLYSNINGER",
    });
  });
});
