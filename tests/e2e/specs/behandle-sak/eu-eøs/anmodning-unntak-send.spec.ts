import { test, expect } from "../../../recording/fixtures";
import { EosAnmodningUnntakPage } from "../../../pages/behandling/eos-anmodning-unntak.page";
import {
  EuEosAnmodningUnntakSvarMock,
  LagretKall,
  TIDLIGERE_MEDLEMSPERIODE_ID,
  mockEuEosAnmodningUnntakSvar,
} from "../../../mocks/euEosAnmodningUnntakSvarMock";

/**
 * E2E-test for «Anmodning om unntak» i EU/EØS Utsendt arbeidstaker / skip / direkte til artikkel 16, før anmodningen
 * er sendt. Saksbehandler velger artikkel det søkes unntak fra, begrunnelse og tidligere medlemsperioder, skriver
 * ytterligere informasjon til SED A001 og sender anmodningen til institusjonen i Danmark.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosAnmodningUnntakSvarMock.ts).
 */

const STEGLISTE = ["Inngang", "Yrkes\u00ADsituasjon", "Virksomhet", "Anmodning om unntak"];
const ANMODNINGSSTEG = "Anmodning om unntak";
const YTTERLIGERE_INFORMASJON = "Ytterligere informasjon til SED (valgfri)";
const FRITEKST_SED = "Arbeidet i Danmark varer i ett år";
const TIDLIGERE_PERIODE = "01.01.2025 - 31.12.2025";
const INSTITUSJON = "DK:DK001";
const DOKUMENTER = ["Orienteringsbrev om anmodning unntak", "SED A001"];
const UNNTAK_FRA = "Rfo. 883/2004 art.13(1)(a)";
const BEGRUNNELSE = "Kort periode i utlandet og retur til norsk arbeidsgiver";
const FOR_LANG_TEKST = "x".repeat(501);
const FOR_LANG_FEIL = "Du kan ikke skrive mer enn 500 tegn";

const lagredeKall = (mock: EuEosAnmodningUnntakSvarMock, path: string): LagretKall[] =>
  mock.lagredeKall.filter((kall) => kall.method === "POST" && kall.path === path);

test.describe("EU/EØS anmodning om unntak - send anmodning", () => {
  let mock: EuEosAnmodningUnntakSvarMock;
  let behandlingPage: EosAnmodningUnntakPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockEuEosAnmodningUnntakSvar(page, { ikkeSendt: true });
    behandlingPage = new EosAnmodningUnntakPage(page);
    await behandlingPage.goto(mock.url);
    await behandlingPage.verifiserStegliste(STEGLISTE);
    await behandlingPage.gåTilSteg(ANMODNINGSSTEG);
    await behandlingPage.verifiserStegTittel(ANMODNINGSSTEG);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal sende anmodning med SED A001 til institusjonen i Danmark", async () => {
    const { behandlingID } = mock;

    await behandlingPage.verifiserValgtMottakerinstitusjon(INSTITUSJON);
    await behandlingPage.verifiserDokumenter(DOKUMENTER);
    await behandlingPage.verifiserTidligereMedlemsperiode(TIDLIGERE_PERIODE, false);

    await behandlingPage.velgUnntakFra(UNNTAK_FRA);
    await behandlingPage.velgBegrunnelse(BEGRUNNELSE);
    await behandlingPage.velgTidligereMedlemsperiode(TIDLIGERE_PERIODE);
    await expect
      .poll(() => lagredeKall(mock, `/api/behandlinger/${behandlingID}/tidligere-medlemsperioder`).at(-1)?.body, {
        message: "Tidligere medlemsperiode skal lagres",
      })
      .toEqual({ tidligere_medlemsperiode_ids: [TIDLIGERE_MEDLEMSPERIODE_ID] });

    await behandlingPage.skrivTekst(YTTERLIGERE_INFORMASJON, FRITEKST_SED);
    await behandlingPage.sendBrevene();

    await expect
      .poll(() => lagredeKall(mock, `/api/saksflyt/anmodningsperioder/${behandlingID}/bestill`).at(-1)?.body, {
        message: "Anmodningen skal bestilles",
      })
      .toEqual({
        mottakerinstitusjon: INSTITUSJON,
        fritekstSed: FRITEKST_SED,
        begrunnelseFritekst: null,
        erFjernarbeidTWFA: false,
        skalBeregneTrygdeavgift: null,
        vedlegg: [],
      });
    expect(
      lagredeKall(mock, `/api/anmodningsperioder/${behandlingID}`).at(-1)?.body,
      "Anmodningsperioden skal lagres med artikkelen det søkes unntak fra",
    ).toMatchObject({
      anmodningsperioder: [{ unntakFraBestemmelse: "FO_883_2004_ART13_1A", unntakFraLovvalgsland: "DK" }],
    });
    expect(
      lagredeKall(mock, `/api/vilkaar/${behandlingID}`).at(-1)?.body,
      "Begrunnelsen skal lagres i vilkåret",
    ).toEqual([
      expect.objectContaining({
        vilkaar: "FO_883_2004_ART16_1",
        oppfylt: true,
        begrunnelseKoder: ["KORTVARIG_PERIODE_RETUR_NORSK_AG"],
      }),
    ]);
  });

  test("skal ikke sende anmodning når ytterligere informasjon er for lang", async () => {
    await behandlingPage.velgUnntakFra(UNNTAK_FRA);
    await behandlingPage.skrivTekst(YTTERLIGERE_INFORMASJON, FOR_LANG_TEKST);
    await behandlingPage.sendBrevene();

    await behandlingPage.verifiserFeilmelding(FOR_LANG_FEIL);
    expect(
      lagredeKall(mock, `/api/saksflyt/anmodningsperioder/${mock.behandlingID}/bestill`),
      "Anmodningen skal ikke bestilles",
    ).toEqual([]);
  });
});
