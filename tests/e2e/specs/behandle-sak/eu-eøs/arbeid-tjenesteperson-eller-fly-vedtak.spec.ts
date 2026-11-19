import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosArbeidTjenestepersonEllerFlyPage } from "../../../pages/behandling/eos-arbeid-tjenesteperson-eller-fly.page";
import {
  EuEosArbeidTjenestepersonEllerFlyMock,
  LagretKall,
  MOTTAKERINSTITUSJON_SVERIGE,
  mockEuEosArbeidTjenestepersonEllerFly,
} from "../../../mocks/euEosArbeidTjenestepersonEllerFlyMock";

/**
 * E2E-test for vedtakssteget i EU/EØS Offentlig tjenesteperson/flyvende personell med norsk lovvalg etter
 * art. 11.3 a (vises som art. 11.5). Når utenlandsk trygdemyndighet skal informeres, velges landet i en landvelger
 * og lagres som avklartefakta INFORMERT_MYNDIGHET.
 *
 * For behandlinger avsluttet før FLYT_PRODUKSJON_DATO_EØS_11_3_B vises den gamle vedtakskomponenten i innsyn.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArbeidTjenestepersonEllerFlyMock.ts).
 */

const STEG = {
  INNGANG: "Kontroller inngangsvilkår",
  VEDTAK: "Omfattet av norsk lovgivning etter Rfo. 883/2004 art.11(5)",
};
const BEGRUNNELSE = "Begrunnelse for vedtak";
const SVERIGE = "Sverige (SE)";
const VIRKSOMHET = {
  avklartefaktaKode: "VIRKSOMHET",
  referanse: "VIRKSOMHET",
  fakta: ["TRUE"],
  subjektID: "999999999",
  begrunnelseKoder: [],
  begrunnelseFritekst: null,
};

const sisteKall = (mock: EuEosArbeidTjenestepersonEllerFlyMock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Offentlig tjenesteperson/flyvende personell - vedtak", () => {
  let mock: EuEosArbeidTjenestepersonEllerFlyMock;
  let behandlingPage: EosArbeidTjenestepersonEllerFlyPage;

  const åpne = async (page: Page, valg: Parameters<typeof mockEuEosArbeidTjenestepersonEllerFly>[1] = {}) => {
    mock = await mockEuEosArbeidTjenestepersonEllerFly(page, valg);
    behandlingPage = new EosArbeidTjenestepersonEllerFlyPage(page);
    await behandlingPage.goto(mock.url);
    await behandlingPage.verifiserStegTittel(STEG.INNGANG);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal lagre landet som skal informeres og sende SED til institusjon i landet", async ({ page }) => {
    await åpne(page);
    const { behandlingID } = mock;
    await behandlingPage.verifiserStegliste(["Inngang", "Virksomhet", "Periode", "Trygdeavgift", "Vedtak"]);

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await behandlingPage.skrivBegrunnelse(BEGRUNNELSE);
    await behandlingPage.velgInformerUtenlandskTrygdemyndighet("Ja");
    await behandlingPage.landSomSkalInformeres.velgMedAutocomplete(SVERIGE, "Sveri");
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/avklartefakta/${behandlingID}`)?.body).toEqual([
      VIRKSOMHET,
      {
        avklartefaktaKode: "INFORMERT_MYNDIGHET",
        referanse: "INFORMERT_MYNDIGHET",
        fakta: ["TRUE"],
        subjektID: "SE",
        begrunnelseKoder: [],
        begrunnelseFritekst: null,
      },
    ]);
    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      fritekstSed: "",
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: [MOTTAKERINSTITUSJON_SVERIGE.id],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal vise informert land låst i innsyn for vedtak fattet før endringen for 11.3 b", async ({ page }) => {
    await åpne(page, { legacyInnsyn: { informertLand: "SE" } });
    await behandlingPage.verifiserStegliste(["Inngang", "Virksomhet", "Vedtak"]);

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await behandlingPage.verifiserLåstLandSomSkalInformeres(SVERIGE);
    expect(mock.lagredeKall, "Innsyn skal ikke lagre noe").toEqual([]);
  });
});
