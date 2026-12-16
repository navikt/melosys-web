import { test, expect } from "../../../recording/fixtures";
import { Page } from "@playwright/test";
import { setDatoFelt } from "../../../utils/testUtils";
import { EosGodkjennUtpekingNorgePage } from "../../../pages/behandling/eos-godkjenn-utpeking-norge.page";
import {
  EuEosGodkjennUtpekingNorgeMock,
  mockEuEosGodkjennUtpekingNorge,
} from "../../../mocks/euEosGodkjennUtpekingNorgeMock";

/**
 * E2E-tester for vedtak ved godkjenning av utpeking av Norge (EU/EØS, mottatt A003 med Norge utpekt etter art. 13(1)(a)).
 *
 * Testene verifiserer brevene og SED-en i forhåndsvisningen, fritekst i forhåndsvisning og fatt vedtak,
 * at A012 ikke sendes når BUC-en er lukket, og at endret lovvalgsperiode lagres og vises i vedtaket.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosGodkjennUtpekingNorgeMock.ts).
 */

const STEGLISTE = ["Inngang", "Virksomhet", "Vurdering", "Vedtak"];
const VIRKSOMHET = "Ståles Stål AS";
const VEDTAKSTITTEL = "Omfattet av norsk trygdelovgivning";
const FRITEKST = "Begrunnelse for vedtaket";
const FRITEKST_SED = "Informasjon til utenlandsk myndighet";
const DOKUMENT = {
  INNVILGELSE: "Innvilgelse yrkesaktiv i flere land",
  A012: "SED A012",
};

test.describe("EU/EØS Godkjenn utpeking av Norge - vedtak", () => {
  let mock: EuEosGodkjennUtpekingNorgeMock;
  let behandlingPage: EosGodkjennUtpekingNorgePage;

  const åpneVedtak = async (page: Page, valg: { bucLukket?: boolean } = {}, periode?: { fom: string; tom: string }) => {
    mock = await mockEuEosGodkjennUtpekingNorge(page, valg);
    behandlingPage = new EosGodkjennUtpekingNorgePage(page);
    await behandlingPage.goto(mock.url);
    await behandlingPage.bekreftOgFortsett("Virksomhet");
    await behandlingPage.velgVirksomhet(VIRKSOMHET);
    await behandlingPage.bekreftOgFortsett("Vurder lovvalgsbeslutningen (A003)");
    if (periode) {
      const aktivtSteg = page.locator(".stegFane--aktiv");
      await setDatoFelt("Fra og med", periode.fom, aktivtSteg);
      await setDatoFelt("Til og med", periode.tom, aktivtSteg);
      await page.keyboard.press("Tab");
    }
    await behandlingPage.velgLovvalgsbeslutning("Godkjenn");
    await behandlingPage.bekreftOgFortsett(VEDTAKSTITTEL);
    await behandlingPage.verifiserStegliste(STEGLISTE);
  };

  const sisteKall = (path: string) => mock.lagredeKall.filter((kall) => kall.path === path).at(-1);

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal ta med fritekst i forhåndsvisning av brev og A012 og i vedtaket", async ({ page }) => {
    await åpneVedtak(page);
    const { behandlingID } = mock;

    await behandlingPage.verifiserTekst("01.01.2031");
    await behandlingPage.verifiserTekst("31.12.2031");
    await behandlingPage.verifiserDokumenter([DOKUMENT.INNVILGELSE, DOKUMENT.A012]);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.skrivTekst("Ytterligere informasjon til SED (valgfri)", FRITEKST_SED);

    await expect(async () => {
      await behandlingPage.forhåndsvis(DOKUMENT.INNVILGELSE);
      expect(
        sisteKall(`/api/dokumenter/v2/pdf/brev/utkast/${behandlingID}`)?.body,
        "Vedtaksbrevet skal ha fritekst",
      ).toEqual(
        expect.objectContaining({ produserbardokument: "INNVILGELSE_YRKESAKTIV_FLERE_LAND", fritekst: FRITEKST }),
      );
    }).toPass();

    await expect(async () => {
      await behandlingPage.forhåndsvis(DOKUMENT.A012);
      expect(sisteKall(`/api/behandlinger/${behandlingID}/sed/A012/utkast`)?.body, "A012 skal ha fritekst").toEqual(
        expect.objectContaining({ fritekst: FRITEKST_SED }),
      );
    }).toPass();

    await behandlingPage.fattVedtak();

    expect(sisteKall(`/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      vedtakstype: "FØRSTEGANGSVEDTAK",
      fritekst: FRITEKST,
      begrunnelseFritekst: FRITEKST,
      fritekstSed: FRITEKST_SED,
      kopiTilArbeidsgiver: false,
      mottakerinstitusjoner: [],
    });
  });

  test("skal ikke vise A012 når BUC-en er lukket", async ({ page }) => {
    await åpneVedtak(page, { bucLukket: true });

    await behandlingPage.verifiserSedFritekstVises(false);
    await behandlingPage.verifiserDokumenter([DOKUMENT.INNVILGELSE]);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(`/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      expect.objectContaining({ fritekst: FRITEKST, fritekstSed: null }),
    );
  });

  test("skal lagre endret lovvalgsperiode og vise den i vedtaket", async ({ page }) => {
    await åpneVedtak(page, {}, { fom: "01.02.2031", tom: "30.11.2031" });

    await expect
      .poll(() => sisteKall(`/api/lovvalgsperioder/${mock.behandlingID}`)?.body, { message: "Feil lovvalgsperiode" })
      .toEqual([
        expect.objectContaining({
          fomDato: "2031-02-01",
          tomDato: "2031-11-30",
          lovvalgsbestemmelse: "FO_883_2004_ART13_1A",
          lovvalgsland: "NO",
          innvilgelsesResultat: "INNVILGET",
        }),
      ]);
    await behandlingPage.verifiserTekst("01.02.2031");
    await behandlingPage.verifiserTekst("30.11.2031");
  });
});
