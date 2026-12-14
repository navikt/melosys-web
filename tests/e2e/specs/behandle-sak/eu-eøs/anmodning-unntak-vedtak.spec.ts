import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosAnmodningUnntakVedtakPage } from "../../../pages/behandling/eos-anmodning-unntak-vedtak.page";
import {
  EuEosAnmodningUnntakSvarMock,
  LagretKall,
  OPPHØRT_ARBEIDSGIVER,
  mockEuEosAnmodningUnntakSvar,
} from "../../../mocks/euEosAnmodningUnntakSvarMock";

/**
 * E2E-test for «Vedtak unntaksbestemmelse» i EU/EØS Utsendt arbeidstaker / skip / direkte til artikkel 16, etter
 * mottatt svar på anmodning om unntak. Er arbeidsgiveren opphørt, kan saksbehandler la være å sende
 * orienteringsbrev til arbeidsgiver. Da ignoreres kontrollen OPPHØRT_ARBEIDSGIVER, og vedtaket kan fattes.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosAnmodningUnntakSvarMock.ts).
 */

const STEGLISTE = [
  "Inngang",
  "Yrkes\u00ADsituasjon",
  "Virksomhet",
  "Anmodning om unntak",
  "Svar på anmodning",
  "Vedtak unntaks\u00ADbestemmelse",
];
const VEDTAKSSTEG = "Vedtak unntaks";
const FRITEKST = "Begrunnelse for vedtak";
const OPPHØRT_ARBEIDSGIVER_TEKST = "Virksomheten er opphørt.";
const KORTERE_PERIODE = "Lovvalget innvilges for en kortere periode";
const NYE_OPPLYSNINGER = "Det er mottatt nye opplysninger i saken";
const DOKUMENT = {
  INNVILGELSE: "Innvilgelse yrkesaktiv",
  AVSLAG: "Avslag eller orientering om anmodning om unntak",
  ORIENTERING: "Orientering til arbeidsgiver om vedtak",
};

const sisteKall = (mock: EuEosAnmodningUnntakSvarMock, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === "POST" && kall.path === path).at(-1);

const fattRequest = (kopiTilArbeidsgiver: boolean) => ({
  behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
  fritekst: FRITEKST,
  begrunnelseFritekst: FRITEKST,
  fritekstSed: null,
  kopiTilArbeidsgiver,
  mottakerinstitusjoner: null,
  vedtakstype: "FØRSTEGANGSVEDTAK",
});

test.describe("EU/EØS anmodning om unntak - vedtak unntaksbestemmelse", () => {
  let mock: EuEosAnmodningUnntakSvarMock;
  let behandlingPage: EosAnmodningUnntakVedtakPage;

  const åpneVedtak = async (page: Page, valg: Parameters<typeof mockEuEosAnmodningUnntakSvar>[1] = {}) => {
    mock = await mockEuEosAnmodningUnntakSvar(page, valg);
    behandlingPage = new EosAnmodningUnntakVedtakPage(page);
    await behandlingPage.goto(mock.url);
    await behandlingPage.verifiserStegliste(STEGLISTE);
    await behandlingPage.gåTilSteg(VEDTAKSSTEG);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal ikke sende orienteringsbrev til arbeidsgiver som standard", async ({ page }) => {
    await åpneVedtak(page);

    await behandlingPage.verifiserKopiTilArbeidsgiver(false);
    await behandlingPage.verifiserBrevmottakere(["BRUKER"]);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      fattRequest(false),
    );
  });

  test("skal sende orienteringsbrev til arbeidsgiver når det er valgt", async ({ page }) => {
    await åpneVedtak(page);

    await behandlingPage.velgKopiTilArbeidsgiver();
    await behandlingPage.verifiserBrevmottakere(["BRUKER", "ARBEIDSGIVER"]);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      fattRequest(true),
    );
  });

  test("skal kunne fatte vedtak uten orienteringsbrev når arbeidsgiver er opphørt", async ({ page }) => {
    await åpneVedtak(page, { opphørtArbeidsgiver: true });

    await behandlingPage.velgKopiTilArbeidsgiver();
    await behandlingPage.verifiserKontrollfeil(OPPHØRT_ARBEIDSGIVER_TEKST, true);
    await behandlingPage.verifiserFattVedtakAktiv(false);

    await behandlingPage.fjernKopiTilArbeidsgiver();
    await behandlingPage.verifiserKontrollfeil(OPPHØRT_ARBEIDSGIVER_TEKST, false);
    await behandlingPage.verifiserBrevmottakere(["BRUKER"]);
    expect(sisteKall(mock, "/api/kontroll/ferdigbehandling")?.body, "Feil kontroll-request").toMatchObject({
      kontrollerSomSkalIgnoreres: [OPPHØRT_ARBEIDSGIVER],
    });

    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      fattRequest(false),
    );
  });

  test("skal lagre kortere periode ved forhåndsvisning og fatte vedtak", async ({ page }) => {
    await åpneVedtak(page);
    const { behandlingID } = mock;

    await behandlingPage.verifiserTekst("01.01.2027");
    await behandlingPage.forkortPeriode(KORTERE_PERIODE, "30.06.2027", "01.02.2027");
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.verifiserDokumenter([DOKUMENT.INNVILGELSE]);
    await behandlingPage.forhåndsvis(DOKUMENT.INNVILGELSE);
    await expect
      .poll(() => sisteKall(mock, `/api/dokumenter/v2/pdf/brev/utkast/${behandlingID}`)?.body, {
        message: "Vedtaksbrevet skal forhåndsvises",
      })
      .toMatchObject({ produserbardokument: "INNVILGELSE_YRKESAKTIV" });
    expect(sisteKall(mock, `/api/lovvalgsperioder/${behandlingID}`)?.body, "Feil lovvalgsperiode").toEqual([
      expect.objectContaining({
        fomDato: "2027-02-01",
        tomDato: "2027-06-30",
        lovvalgsbestemmelse: "FO_883_2004_ART16_1",
      }),
    ]);

    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      fattRequest(false),
    );
  });

  test("skal kreve grunn for nytt vedtak ved ny vurdering", async ({ page }) => {
    await åpneVedtak(page, { nyVurdering: true });

    await behandlingPage.verifiserKopiTilArbeidsgiverVises(false);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.verifiserFattVedtakAktiv(false);

    await behandlingPage.velgGrunnForNyttVedtak(NYE_OPPLYSNINGER);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual({
      ...fattRequest(false),
      nyVurderingBakgrunn: "NYE_OPPLYSNINGER",
    });
  });

  test("skal fatte vedtak ved delvis innvilgelse med perioden fra svaret", async ({ page }) => {
    await åpneVedtak(page, { svarType: "DELVIS_INNVILGELSE", endretPeriode: { fom: "2027-01-01", tom: "2027-06-30" } });

    await behandlingPage.verifiserStegTittel("Delvis innvilgelse");
    await behandlingPage.verifiserTekst("30.06.2027");
    await behandlingPage.velgKopiTilArbeidsgiver();
    await behandlingPage.verifiserDokumenter([DOKUMENT.INNVILGELSE, DOKUMENT.ORIENTERING]);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      fattRequest(true),
    );
  });

  test("skal fatte vedtak ved avslag", async ({ page }) => {
    await åpneVedtak(page, { svarType: "AVSLAG" });

    await behandlingPage.verifiserStegTittel("Avslag");
    await behandlingPage.verifiserDokumenter([DOKUMENT.AVSLAG]);
    const [kontrollSvar] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/kontroll/ferdigbehandling" &&
          response.request().method() === "POST" &&
          response.request().postDataJSON()?.kontrollerSomSkalIgnoreres?.length === 0,
      ),
      behandlingPage.velgKopiTilArbeidsgiver(),
    ]);
    expect(kontrollSvar.ok(), "Kontrollen etter valg av orienteringsbrev skal lykkes").toBe(true);
    await behandlingPage.verifiserDokumenter([DOKUMENT.AVSLAG, DOKUMENT.ORIENTERING]);
    await behandlingPage.skrivFritekst(FRITEKST);
    await behandlingPage.forhåndsvis(DOKUMENT.AVSLAG);
    await expect
      .poll(() => sisteKall(mock, `/api/dokumenter/v2/pdf/brev/utkast/${mock.behandlingID}`)?.body, {
        message: "Avslagsbrevet skal forhåndsvises",
      })
      .toMatchObject({ produserbardokument: "AVSLAG_YRKESAKTIV" });
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, `/api/saksflyt/vedtak/${mock.behandlingID}/fatt`)?.body, "Feil fatt-request").toEqual(
      fattRequest(true),
    );
  });
});
