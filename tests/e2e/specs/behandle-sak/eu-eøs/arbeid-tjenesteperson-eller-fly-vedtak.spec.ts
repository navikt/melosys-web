import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosArbeidTjenestepersonEllerFlyPage } from "../../../pages/behandling/eos-arbeid-tjenesteperson-eller-fly.page";
import {
  EuEosArbeidTjenestepersonEllerFlyMock,
  LagretKall,
  MOTTAKERINSTITUSJON_SVERIGE,
  MOTTAKERINSTITUSJON_SVERIGE_2,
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
  VEDTAK_11_3_B: "Omfattet av norsk lovgivning etter Rfo. 883/2004 art.11(3)(b)",
};
const BEGRUNNELSE = "Begrunnelse for vedtak";
const SED_TEKST = "Ytterligere informasjon til SED";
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

  test("skal ikke sende SED eller orienteringsbrev når det er valgt bort", async ({ page }) => {
    await åpne(page);
    const { behandlingID } = mock;

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await behandlingPage.velgInformerUtenlandskTrygdemyndighet("Nei");
    await behandlingPage.sendOrienteringsbrevTilArbeidsgiver(false);
    await expect
      .poll(() => sisteKall(mock, "POST", "/api/kontroll/ferdigbehandling")?.body, {
        message: "Kontrollen skal ignorere opphørt arbeidsgiver",
      })
      .toEqual(expect.objectContaining({ kontrollerSomSkalIgnoreres: ["OPPHØRT_ARBEIDSGIVER"] }));
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: null,
      fritekstSed: "",
      kopiTilArbeidsgiver: false,
      mottakerinstitusjoner: [],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal sende tom institusjonsliste når landet ikke har institusjoner", async ({ page }) => {
    await åpne(page, { institusjoner: [] });
    const { behandlingID } = mock;

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await behandlingPage.velgInformerUtenlandskTrygdemyndighet("Ja");
    await behandlingPage.landSomSkalInformeres.velgMedAutocomplete(SVERIGE, "Sveri");
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: null,
      fritekstSed: "",
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: [],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal kreve institusjon når landet har flere", async ({ page }) => {
    await åpne(page, { institusjoner: [MOTTAKERINSTITUSJON_SVERIGE, MOTTAKERINSTITUSJON_SVERIGE_2] });
    const { behandlingID } = mock;

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await behandlingPage.velgInformerUtenlandskTrygdemyndighet("Ja");
    await behandlingPage.landSomSkalInformeres.velgMedAutocomplete(SVERIGE, "Sveri");
    await behandlingPage.verifiserValgtMottakerinstitusjon("");
    await behandlingPage.verifiserKanFatteVedtak(false);
    await behandlingPage.velgMottakerinstitusjon(MOTTAKERINSTITUSJON_SVERIGE_2.navn);
    await behandlingPage.skrivTekst("Ytterligere informasjon til SED (valgfri)", SED_TEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: null,
      fritekstSed: SED_TEKST,
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: [MOTTAKERINSTITUSJON_SVERIGE_2.id],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal kreve grunn for nytt vedtak ved ny vurdering", async ({ page }) => {
    await åpne(page, { nyVurdering: true });
    const { behandlingID } = mock;

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK);
    await behandlingPage.velgInformerUtenlandskTrygdemyndighet("Nei");
    await behandlingPage.verifiserKanFatteVedtak(false);
    await behandlingPage.velgGrunnForNyttVedtak("Det er mottatt nye opplysninger i saken");
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: null,
      fritekstSed: "",
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: [],
      vedtakstype: "FØRSTEGANGSVEDTAK",
      nyVurderingBakgrunn: "NYE_OPPLYSNINGER",
    });
  });

  test("skal sende SED til valgt institusjon i arbeidslandet ved art. 11.3 b", async ({ page }) => {
    await åpne(page, { art11_3B: true, institusjoner: [MOTTAKERINSTITUSJON_SVERIGE, MOTTAKERINSTITUSJON_SVERIGE_2] });
    const { behandlingID } = mock;

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK_11_3_B);
    await behandlingPage.verifiserValgtInstitusjon("Sverige", "");
    await behandlingPage.verifiserKanFatteVedtak(false);
    await behandlingPage.velgInstitusjon("Sverige", MOTTAKERINSTITUSJON_SVERIGE_2.navn);
    await behandlingPage.skrivBegrunnelse(BEGRUNNELSE);
    await behandlingPage.skrivTekst("Ytterligere informasjon til SED (valgfri)", SED_TEKST);
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      fritekstSed: SED_TEKST,
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: [MOTTAKERINSTITUSJON_SVERIGE_2.id],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal ikke sende SED når utenlandsk trygdemyndighet ikke skal informeres ved art. 11.3 b", async ({ page }) => {
    await åpne(page, { art11_3B: true });
    const { behandlingID } = mock;

    await behandlingPage.gåTilSteg("Vedtak");
    await behandlingPage.verifiserStegTittel(STEG.VEDTAK_11_3_B);
    await behandlingPage.velgInformerUtenlandskTrygdemyndighet("Nei");
    await behandlingPage.verifiserIngenInstitusjonsvelger();
    await behandlingPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      fritekst: null,
      fritekstSed: "",
      kopiTilArbeidsgiver: true,
      mottakerinstitusjoner: null,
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
