import { Page } from "@playwright/test";
import { test, expect } from "../../../recording/fixtures";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { avklartfakta, EuEosArtikkel13Mock, LagretKall, mockEuEosArtikkel13 } from "../../../mocks/euEosArtikkel13Mock";

/**
 * E2E-test for EU/EØS Arbeid i flere land der et annet land enn Norge utpekes etter artikkel 13.
 * Dekker landvelgerne «Velg lovvalgsland» (utpek land), «Velg land:» (vurdering av 13.2 b og 13.1 b)
 * og «Har forretningssted i» (vurdering av 13.1 b).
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
  VURDERING_13_1_B: "Vurdering av artikkel 13 nr. 1 bokstav b",
  VURDERING_13_2_B: "Vurdering av artikkel 13 nr. 2 bokstav b",
  UTPEK_13_1_B: "Utpek land etter artikkel 13.1 bokstav b",
  UTPEK_13_2_B: "Utpek land etter artikkel 13 nr. 2 bokstav b",
  UTPEK_13_4: "Utpek land etter artikkel 13.4",
};
const VIRKSOMHET = "Ståles Stål AS";
const VIRKSOMHET_ORGNR = "999999999";
const ARTIKKEL_13_1_B_I = "13.1 b i: en arbeidsgiver";
const SVERIGE = "Sverige (SE)";
const SØKETEKST = "Sverige";
const FORRETNINGSSTED = "Tyskland (DE)";
const FORRETNINGSSTED_SØKETEKST = "Tysk";

const utpekingsperiode = (lovvalgsbestemmelse: string) => ({
  fomDato: "2027-10-01",
  tomDato: "2027-10-31",
  lovvalgsbestemmelse,
  tilleggsbestemmelse: null,
  lovvalgsland: "SE",
});

/** Avklaringer som gjøres i steget har ikke avklartefaktaKode før de er lagret */
const nyAvklaring = (referanse: string, fakta: string, subjektID: string | null = null) => ({
  ...avklartfakta(referanse, fakta, subjektID),
  avklartefaktaKode: null,
});

const sisteKall = (mock: EuEosArtikkel13Mock, method: string, path: string): LagretKall | undefined =>
  mock.lagredeKall.filter((kall) => kall.method === method && kall.path === path).at(-1);

test.describe("EU/EØS Arbeid i flere land, artikkel 13 - utpek annet land", () => {
  let mock: EuEosArtikkel13Mock;
  let flereLandPage: EosArbeidFlereLandPage;

  const åpneOgGåTilArbeidsmønster = async (page: Page, ekstraAvklartefakta: ReturnType<typeof avklartfakta>[]) => {
    mock = await mockEuEosArtikkel13(page, { forskuddsfakturering: true, ekstraAvklartefakta });
    flereLandPage = new EosArbeidFlereLandPage(page);
    await flereLandPage.goto(mock.url);
    await flereLandPage.verifiserStegTittel(STEG.INNGANG);
    await flereLandPage.bekreftOgFortsett(STEG.BOSTED);
    await flereLandPage.bekreftOgFortsett(STEG.VIRKSOMHET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSLAND);
    await flereLandPage.bekreftOgFortsett(STEG.YRKESAKTIVITET);
    await flereLandPage.bekreftOgFortsett(STEG.ARBEIDSMONSTER);
  };

  const avklartefaktaFraSisteLagring = (referanse: string) =>
    (sisteKall(mock, "POST", `/api/avklartefakta/${mock.behandlingID}`)?.body as { referanse: string }[]).filter(
      (fakta) => fakta.referanse === referanse,
    );

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("skal velge lovvalgsland og utpeke det etter artikkel 13.4", async ({ page }) => {
    await åpneOgGåTilArbeidsmønster(page, [
      avklartfakta("YRKESAKTIVITET", "TJENESTEPERSON_NORSK_STATSFORVANTLING"),
      avklartfakta("OFFENTLIG_ARBEID_ANTALL_LAND", "ANNET_LAND_OG_ANNEN_VIRKSOMHET"),
    ]);
    await flereLandPage.bekreftOgFortsett(STEG.UTPEK_13_4);

    // Utpekingsperioden lagres debounced etter landvalg. Vent på lagringen før vedtak, ellers kan den komme etter
    // at behandlingen er forlatt.
    const utpekingsperiodeLagret = page.waitForRequest(
      (request) => request.method() === "POST" && request.url().endsWith(`/api/utpekingsperioder/${mock.behandlingID}`),
    );
    await flereLandPage.lovvalgsland.velgMedAutocomplete(SVERIGE, SØKETEKST);
    await utpekingsperiodeLagret;
    await flereLandPage.fattVedtak();

    expect(sisteKall(mock, "POST", `/api/utpekingsperioder/${mock.behandlingID}`)?.body).toEqual({
      utpekingsperioder: [utpekingsperiode("FO_883_2004_ART13_4")],
    });
    expect(sisteKall(mock, "POST", "/api/fagsaker/MEL-9007/utpek")?.body).toEqual({
      mottakerinstitusjoner: [],
      fritekstSed: null,
      fritekstBrev: null,
    });
  });

  test("skal velge land for interessesenter i vurdering av 13.2 b", async ({ page }) => {
    await åpneOgGåTilArbeidsmønster(page, [avklartfakta("YRKESAKTIVITET", "SELVSTENDIG_NAERINGSDRIVENDE")]);
    await flereLandPage.velgAktivitetINorge("Mindre enn 25%");
    await flereLandPage.bekreftOgFortsett(STEG.VURDERING_13_2_B);

    await flereLandPage.velgInteressesenter("Annet");
    await flereLandPage.omfattesILand.velgMedAutocomplete(SVERIGE, SØKETEKST);
    await flereLandPage.bekreftOgFortsett(STEG.UTPEK_13_2_B);

    expect(avklartefaktaFraSisteLagring("OMFATTES_I_LAND")).toEqual([nyAvklaring("OMFATTES_I_LAND", "SE")]);
  });

  test("skal velge forretningssted og land i vurdering av 13.1 b", async ({ page }) => {
    await åpneOgGåTilArbeidsmønster(page, []);
    await flereLandPage.velgAktivitetINorge("Mindre enn 25%");
    await flereLandPage.bekreftOgFortsett(STEG.VURDERING_13_1_B);

    await flereLandPage.forretningssted(VIRKSOMHET).velgMedAutocomplete(FORRETNINGSSTED, FORRETNINGSSTED_SØKETEKST);
    await flereLandPage.velgArtikkel13_1b(ARTIKKEL_13_1_B_I);
    await flereLandPage.velgLandSøkerenOmfattesI("Annet");
    await flereLandPage.omfattesILand.velgMedAutocomplete(SVERIGE, SØKETEKST);
    await flereLandPage.bekreftOgFortsett(STEG.UTPEK_13_1_B);

    expect(avklartefaktaFraSisteLagring("ARBEIDSGIVERS_FORRETNINGSSTED")).toEqual([
      nyAvklaring("ARBEIDSGIVERS_FORRETNINGSSTED", "DE", VIRKSOMHET_ORGNR),
    ]);
    expect(avklartefaktaFraSisteLagring("OMFATTES_I_NORGE")).toEqual([nyAvklaring("OMFATTES_I_NORGE", "FALSE")]);
    expect(avklartefaktaFraSisteLagring("OMFATTES_I_LAND")).toEqual([nyAvklaring("OMFATTES_I_LAND", "SE")]);
    expect(sisteKall(mock, "POST", `/api/utpekingsperioder/${mock.behandlingID}`)?.body).toEqual({
      utpekingsperioder: [utpekingsperiode("FO_883_2004_ART13_1B1")],
    });
  });
});
