import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { SoknadslandPage } from "../../../pages/behandling/soknadsland.page";
import { avklartfakta, EuEosArtikkel13Mock, LagretKall, mockEuEosArtikkel13 } from "../../../mocks/euEosArtikkel13Mock";

/**
 * E2E-test for skjemaene i «Utpek land etter artikkel 13» og vedtak etter artikkel 13 (forskuddsfakturering av):
 * mottakerinstitusjoner, kortere periode, fritekst, ny vurdering og marginalt arbeid.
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
  UTPEK_13_4: "Utpek land etter artikkel 13.4",
};
const SVERIGE = "Sverige";
const SØKEPERIODE_FOM = "2027-10-01";
const BEGRUNNELSE = "Begrunnelse for vedtak";
const SED_TEKST = "Tekst til SED";
const BREV_TEKST = "Tekst til orienteringsbrev";
const KORTERE_LOVVALG = "Lovvalget innvilges for en kortere periode";
const KORTERE_UTPEKING = "Utpekingen gjelder for en kortere periode";
const INSTITUSJON_1 = { id: "SE:1", navn: "Försäkringskassan" };
const INSTITUSJON_2 = { id: "SE:2", navn: "Skatteverket" };

const sisteKall = (mock: EuEosArtikkel13Mock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Arbeid i flere land, artikkel 13 - skjema for utpek land og vedtak", () => {
  let mock: EuEosArtikkel13Mock;
  let flereLandPage: EosArbeidFlereLandPage;

  const åpneOgGåTilArbeidsmønster = async (page: Page, valg: Partial<Parameters<typeof mockEuEosArtikkel13>[1]>) => {
    mock = await mockEuEosArtikkel13(page, { forskuddsfakturering: false, ...valg });
    flereLandPage = new EosArbeidFlereLandPage(page);
    await flereLandPage.goto(mock.url);
    await flereLandPage.verifiserStegTittel(STEG.INNGANG);
    await flereLandPage.bekreftOgFortsett(STEG.BOSTED);
    await flereLandPage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSLAND);
    await flereLandPage.bekreftOgFortsett(STEG.YRKESAKTIVITET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSMONSTER);
  };

  const gåTilVedtak = async (page: Page, valg: Partial<Parameters<typeof mockEuEosArtikkel13>[1]> = {}) => {
    await åpneOgGåTilArbeidsmønster(page, valg);
    await flereLandPage.velgAktivitetINorge("25% eller mer");
    await flereLandPage.bekreftOgFortsett(STEG.VEDTAK);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal kreve institusjon, forkorte lovvalgsperioden og sende fritekst til SED", async ({ page }) => {
    await gåTilVedtak(page, { mottakerinstitusjoner: { SE: [INSTITUSJON_1, INSTITUSJON_2] } });
    const { behandlingID } = mock;

    await flereLandPage.verifiserValgtInstitusjon(SVERIGE, "");
    await flereLandPage.verifiserKanFatteVedtak(false);
    await flereLandPage.velgInstitusjon(SVERIGE, INSTITUSJON_2.navn);
    await flereLandPage.verifiserKanFatteVedtak(true);

    await flereLandPage.forkortPeriode(KORTERE_LOVVALG, "20.10.2027", "05.10.2027");
    await flereLandPage.velgKorterePeriode(KORTERE_LOVVALG, false);
    await flereLandPage.velgKorterePeriode(KORTERE_LOVVALG, true);
    await flereLandPage.verifiserTekst("05.10.2027 - 20.10.2027");
    await flereLandPage.skrivBegrunnelse(BEGRUNNELSE);
    await flereLandPage.skrivTekst("Ytterligere informasjon til SED (valgfri)", SED_TEKST);
    await flereLandPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/lovvalgsperioder/${behandlingID}`)?.body).toEqual([
      expect.objectContaining({ fomDato: "2027-10-05", tomDato: "2027-10-20", lovvalgsland: "NO" }),
    ]);
    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FORELOEPIG_FASTSATT_LOVVALGSLAND",
      fritekst: BEGRUNNELSE,
      fritekstSed: SED_TEKST,
      mottakerinstitusjoner: [INSTITUSJON_2.id],
      vedtakstype: "FØRSTEGANGSVEDTAK",
    });
  });

  test("skal kreve grunn for nytt vedtak ved ny vurdering", async ({ page }) => {
    await gåTilVedtak(page, { nyVurdering: true });
    const { behandlingID } = mock;

    await flereLandPage.verifiserKanFatteVedtak(false);
    await flereLandPage.velgGrunnForNyttVedtak("Det er mottatt nye opplysninger i saken");
    await flereLandPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual({
      behandlingsresultatTypeKode: "FORELOEPIG_FASTSATT_LOVVALGSLAND",
      fritekst: null,
      fritekstSed: null,
      mottakerinstitusjoner: [],
      vedtakstype: "FØRSTEGANGSVEDTAK",
      nyVurderingBakgrunn: "NYE_OPPLYSNINGER",
    });
  });

  test("skal velge eneste institusjon automatisk og fjerne velgeren når arbeidet blir marginalt", async ({ page }) => {
    await gåTilVedtak(page, { mottakerinstitusjoner: { SE: [INSTITUSJON_1] } });
    const { behandlingID } = mock;
    await flereLandPage.verifiserValgtInstitusjon(SVERIGE, INSTITUSJON_1.id);

    await flereLandPage.gåTilSteg("Arbeids\u00ADmønster");
    await flereLandPage.verifiserStegTittel(STEG.ARBEIDSMONSTER);
    await flereLandPage.kryssAvMarginaltArbeid(SVERIGE);
    await flereLandPage.bekreftOgFortsett(STEG.VEDTAK);

    await flereLandPage.verifiserIngenInstitusjonsvelger();
    await flereLandPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/saksflyt/vedtak/${behandlingID}/fatt`)?.body).toEqual(
      expect.objectContaining({ mottakerinstitusjoner: [] }),
    );
  });

  test("arbeidsmønster viser ukjente søknadsland før autolagring", async ({ page }) => {
    const søknadsland = new SoknadslandPage(page);
    await søknadsland.installerKlokke();
    await åpneOgGåTilArbeidsmønster(page, {});
    await flereLandPage.verifiserIkkeTekst("Flere land. Ikke kjent hvilke");

    await søknadsland.åpnePanel();
    await søknadsland.rediger();
    await søknadsland.stoppKlokken();
    await søknadsland.fjern("Norge");
    await søknadsland.fjern(SVERIGE);
    await søknadsland.klikkFlereLandUkjentHvilke();

    await flereLandPage.verifiserTekst("Flere land. Ikke kjent hvilke");
  });

  test("skal velge institusjon, forkorte utpekingen og sende fritekst", async ({ page }) => {
    await åpneOgGåTilArbeidsmønster(page, {
      forskuddsfakturering: true,
      mottakerinstitusjoner: { SE: [INSTITUSJON_1, INSTITUSJON_2] },
      ekstraAvklartefakta: [
        avklartfakta("YRKESAKTIVITET", "TJENESTEPERSON_NORSK_STATSFORVANTLING"),
        avklartfakta("OFFENTLIG_ARBEID_ANTALL_LAND", "ANNET_LAND_OG_ANNEN_VIRKSOMHET"),
      ],
    });
    await flereLandPage.bekreftOgFortsett(STEG.UTPEK_13_4);
    const { behandlingID } = mock;

    const utpekingsperiodeLagret = page.waitForRequest(
      (request) => request.method() === "POST" && request.url().endsWith(`/api/utpekingsperioder/${behandlingID}`),
    );
    await flereLandPage.lovvalgsland.velgMedAutocomplete("Sverige (SE)", SVERIGE);
    await utpekingsperiodeLagret;
    await flereLandPage.verifiserKanFatteVedtak(false);
    await flereLandPage.velgInstitusjon(SVERIGE, INSTITUSJON_1.navn);

    const forkortetLagret = page.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        request.url().endsWith(`/api/utpekingsperioder/${behandlingID}`) &&
        request.postData()?.includes("2027-10-20") === true,
    );
    await flereLandPage.forkortPeriode(KORTERE_UTPEKING, "20.10.2027");
    await forkortetLagret;
    await flereLandPage.skrivTekst("Fritekst til orienteringsbrev", BREV_TEKST);
    await flereLandPage.skrivTekst("Ytterligere informasjon til SED (valgfri)", SED_TEKST);
    await flereLandPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/utpekingsperioder/${behandlingID}`)?.body).toEqual({
      utpekingsperioder: [
        expect.objectContaining({ fomDato: SØKEPERIODE_FOM, tomDato: "2027-10-20", lovvalgsland: "SE" }),
      ],
    });
    expect(sisteKall(mock, "POST", "/api/fagsaker/MEL-9007/utpek")?.body).toEqual({
      mottakerinstitusjoner: [INSTITUSJON_1.id],
      fritekstSed: SED_TEKST,
      fritekstBrev: BREV_TEKST,
    });
  });
});
