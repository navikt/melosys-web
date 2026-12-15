import { test, expect } from "../../../recording/fixtures";
import { EosAnmodningUnntakPage } from "../../../pages/behandling/eos-anmodning-unntak.page";
import {
  EuEosAnmodningUnntakSvarMock,
  LagretKall,
  mockEuEosAnmodningUnntakSvar,
} from "../../../mocks/euEosAnmodningUnntakSvarMock";

/**
 * E2E-test for «Svar på anmodning» i EU/EØS Utsendt arbeidstaker / skip / direkte til artikkel 16. Svaret fra
 * utenlandsk myndighet lagres fortløpende, og vedtakssteget vises når svaret er gyldig.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosAnmodningUnntakSvarMock.ts).
 */

const STEGLISTE_UTEN_SVAR = [
  "Inngang",
  "Yrkes\u00ADsituasjon",
  "Virksomhet",
  "Anmodning om unntak",
  "Svar på anmodning",
];
const STEGLISTE = [...STEGLISTE_UTEN_SVAR, "Vedtak unntaks\u00ADbestemmelse"];
const SVARSTEG = "Svar på anmodning";
const SVARSTEG_TITTEL = "Svar på anmodning om unntak";
const BEGRUNNELSE = "Avslått av utenlandsk myndighet";
const NY_BEGRUNNELSE = "Innvilget for første halvår";
const UTENFOR_SØKNADSPERIODEN = "Utenfor søknadsperioden";

const lagredeSvar = (mock: EuEosAnmodningUnntakSvarMock): LagretKall[] =>
  mock.lagredeKall.filter((kall) => kall.method === "POST" && kall.path === "/api/anmodningsperioder/12/svar");

test.describe("EU/EØS anmodning om unntak - svar på anmodning", () => {
  let mock: EuEosAnmodningUnntakSvarMock;
  let behandlingPage: EosAnmodningUnntakPage;

  const åpneSvarsteg = async (stegliste: string[]) => {
    await behandlingPage.goto(mock.url);
    await behandlingPage.verifiserStegliste(stegliste);
    await behandlingPage.gåTilSteg(SVARSTEG);
    await behandlingPage.verifiserStegTittel(SVARSTEG_TITTEL);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal vise vedtakssteget først når et gyldig svar er lagret", async ({ page }) => {
    mock = await mockEuEosAnmodningUnntakSvar(page, { utenSvar: true });
    behandlingPage = new EosAnmodningUnntakPage(page);
    await åpneSvarsteg(STEGLISTE_UTEN_SVAR);
    await behandlingPage.verifiserBekreftAktiv(false);

    await behandlingPage.velgSvar("Delvis innvilgelse");
    await behandlingPage.fyllEndretPeriode("01.01.2027", "31.12.2028");
    await behandlingPage.verifiserFeilmelding(UTENFOR_SØKNADSPERIODEN);
    await behandlingPage.verifiserStegliste(STEGLISTE_UTEN_SVAR);
    expect(lagredeSvar(mock), "Ugyldig svar skal ikke lagres").toEqual([]);

    await behandlingPage.velgSvar("Innvilgelse");
    await expect
      .poll(() => lagredeSvar(mock).at(-1)?.body, { message: "Svaret skal lagres", timeout: 10000 })
      .toMatchObject({ anmodningsperiodeSvarType: "INNVILGELSE" });
    await behandlingPage.verifiserStegliste(STEGLISTE);
    await behandlingPage.bekreftOgFortsett("Omfattet av norsk trygdelovgivning");
  });

  test.describe("med lagret avslag", () => {
    test.beforeEach(async ({ page }) => {
      mock = await mockEuEosAnmodningUnntakSvar(page, { svarType: "AVSLAG" });
      behandlingPage = new EosAnmodningUnntakPage(page);
      await åpneSvarsteg(STEGLISTE);
    });

    test("skal lagre delvis innvilgelse og gå videre til vedtak", async () => {
      await behandlingPage.verifiserValgtSvar("Avslag");
      await behandlingPage.verifiserSvarBegrunnelse(BEGRUNNELSE);

      await behandlingPage.velgSvar("Delvis innvilgelse");
      await behandlingPage.verifiserBekreftAktiv(false);

      await behandlingPage.fyllEndretPeriode("01.01.2027", "30.06.2027");
      await behandlingPage.skrivSvarBegrunnelse(NY_BEGRUNNELSE);

      await expect
        .poll(() => lagredeSvar(mock).at(-1)?.body, { message: "Svaret skal lagres", timeout: 10000 })
        .toEqual({
          anmodningsperiodeSvarType: "DELVIS_INNVILGELSE",
          endretPeriode: { fom: "2027-01-01", tom: "2027-06-30" },
          begrunnelseFritekst: NY_BEGRUNNELSE,
        });
      await behandlingPage.bekreftOgFortsett("Delvis innvilgelse");
    });

    test("skal ikke lagre delvis innvilgelse med periode utenfor søknadsperioden", async () => {
      await behandlingPage.velgSvar("Delvis innvilgelse");
      await behandlingPage.fyllEndretPeriode("01.01.2027", "31.12.2028");

      await behandlingPage.verifiserFeilmelding(UTENFOR_SØKNADSPERIODEN);
      await behandlingPage.verifiserBekreftAktiv(false);
      expect(
        lagredeSvar(mock).filter(
          (kall) => (kall.body as { anmodningsperiodeSvarType: string }).anmodningsperiodeSvarType !== "AVSLAG",
        ),
        "Ugyldig svar skal ikke lagres",
      ).toEqual([]);
    });

    test("skal lagre innvilgelse uten periode og begrunnelse", async () => {
      await behandlingPage.velgSvar("Innvilgelse");

      await expect
        .poll(() => lagredeSvar(mock).at(-1)?.body, { message: "Svaret skal lagres", timeout: 10000 })
        .toEqual({
          anmodningsperiodeSvarType: "INNVILGELSE",
          endretPeriode: { fom: null, tom: null },
          begrunnelseFritekst: BEGRUNNELSE,
        });
      await behandlingPage.bekreftOgFortsett("Omfattet av norsk trygdelovgivning");
    });
  });
});
