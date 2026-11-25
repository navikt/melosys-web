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
});
