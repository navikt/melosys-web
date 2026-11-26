import { test, expect } from "../../../recording/fixtures";
import { EosAvslagPage } from "../../../pages/behandling/eos-avslag.page";
import { EuEosAvslagMock, mockEuEosAvslag } from "../../../mocks/euEosAvslagMock";

/**
 * E2E-tester for steget «Avslag» i EU/EØS Utsendt arbeidstaker, etter avslag etter art. 12.1 og 16.1.
 *
 * Testene verifiserer at begrunnelsene fra vilkårene vises, at fritekst og orienteringsbrev til arbeidsgiver
 * sendes ved fatt vedtak, og at grunn for nytt vedtak kreves ved ny vurdering.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosAvslagMock.ts).
 */

const VURDERING_ARBEIDSTAKER = { navn: "Vurdering arbeidstaker", tittel: "Vurdering arbeidstaker" };
const AVSLAG = "Nei, jeg vil avslå søknaden etter artikkel 12.1 og 16.1 (kun EØS-forordningen)";
const LEGEND = {
  UTSENDING_IKKE_OPPFYLT: "Legg til begrunnelse for at utsendingsbestemmelse ikke er oppfylt",
  UNNTAK_IKKE_OPPFYLT: "Legg til begrunnelse for at unntaksbestemmelse ikke er oppfylt",
};
const BEGRUNNELSE = {
  ART12_1: "Søkeren fyller ikke kriteriene for artikkel 12. nr. 1:",
  ART16_1: "Søkeren fyller ikke kriteriene for artikkel 16, nr. 1:",
};
const GRUNN_FOR_NYTT_VEDTAK = { tekst: "Det er mottatt nye opplysninger i saken", kode: "NYE_OPPLYSNINGER" };
const FATT_PATH = "/api/saksflyt/vedtak/9001/fatt";
const KONTROLL_PATH = "/api/kontroll/ferdigbehandling";

test.describe("EU/EØS Utsendt arbeidstaker - avslag etter art. 12.1 og 16.1", () => {
  let mock: EuEosAvslagMock;
  let avslag: EosAvslagPage;

  const gåTilAvslag = async () => {
    await avslag.gåTilSteg(VURDERING_ARBEIDSTAKER.navn, VURDERING_ARBEIDSTAKER.tittel);
    await avslag.velgSvar(AVSLAG);
    await avslag.kryssAvBegrunnelser(LEGEND.UTSENDING_IKKE_OPPFYLT, ["Utsendingen er ment å vare mer enn 24 md."]);
    await avslag.kryssAvBegrunnelser(LEGEND.UNNTAK_IKKE_OPPFYLT, ["Særlig avslagsgrunn"]);
    await avslag.bekreftOgHentLagredeVilkaar();
    await avslag.verifiserAvslagssteg();
  };

  const fattKall = () => mock.postKall.filter((kall) => kall.path === FATT_PATH).map((kall) => kall.body);

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Alle API-kall skal være mocket").toEqual([]);
  });

  test("fatter vedtak med fritekst og orienteringsbrev til arbeidsgiver", async ({ page }) => {
    mock = await mockEuEosAvslag(page);
    avslag = new EosAvslagPage(page);
    await avslag.goto(mock.url);
    await gåTilAvslag();

    await avslag.verifiserBegrunnelse(BEGRUNNELSE.ART12_1);
    await avslag.verifiserBegrunnelse(BEGRUNNELSE.ART16_1);
    await avslag.verifiserBrevmottakere(["BRUKER"]);

    await avslag.skrivFritekst("Begrunnelse for avslaget");
    await avslag.kryssAvKopiTilArbeidsgiver();
    await avslag.verifiserBrevmottakere(["BRUKER", "ARBEIDSGIVER"]);

    await expect
      .poll(() => mock.postKall.filter((kall) => kall.path === KONTROLL_PATH).at(-1)?.body, {
        message: "Kontrollen skal ikke ignorere opphørt arbeidsgiver når orienteringsbrev sendes",
      })
      .toEqual(expect.objectContaining({ behandlingID: 9001, kontrollerSomSkalIgnoreres: [] }));

    await avslag.fattVedtak();

    expect(fattKall(), "Feil payload i fatt vedtak").toEqual([
      {
        behandlingsresultatTypeKode: "AVSLAG_SØKNAD",
        fritekst: "Begrunnelse for avslaget",
        fritekstSed: null,
        kopiTilArbeidsgiver: true,
        mottakerinstitusjoner: null,
        vedtakstype: "FØRSTEGANGSVEDTAK",
      },
    ]);
  });

  test("kan ikke fatte vedtak når fritekst er over 4000 tegn", async ({ page }) => {
    mock = await mockEuEosAvslag(page);
    avslag = new EosAvslagPage(page);
    await avslag.goto(mock.url);
    await gåTilAvslag();

    await avslag.skrivFritekst("a".repeat(4001));
    await avslag.verifiserFeilmelding("Du kan ikke skrive mer enn 4000 tegn");
    await avslag.verifiserFattVedtakAktiv(false);

    await avslag.skrivFritekst("a".repeat(4000));
    await avslag.verifiserFattVedtakAktiv(true);
  });

  test("ny vurdering krever grunn for nytt vedtak", async ({ page }) => {
    mock = await mockEuEosAvslag(page, { nyVurdering: true });
    avslag = new EosAvslagPage(page);
    await avslag.goto(mock.url);
    await gåTilAvslag();

    await avslag.verifiserKopiTilArbeidsgiverSkjult();
    await avslag.verifiserFattVedtakAktiv(false);

    await avslag.velgGrunnForNyttVedtak(GRUNN_FOR_NYTT_VEDTAK.tekst);
    await avslag.skrivFritekst("Nye opplysninger");
    await avslag.fattVedtak();

    expect(fattKall(), "Feil payload i fatt vedtak").toEqual([
      {
        behandlingsresultatTypeKode: "AVSLAG_SØKNAD",
        fritekst: "Nye opplysninger",
        fritekstSed: null,
        kopiTilArbeidsgiver: false,
        mottakerinstitusjoner: null,
        vedtakstype: "FØRSTEGANGSVEDTAK",
        nyVurderingBakgrunn: GRUNN_FOR_NYTT_VEDTAK.kode,
      },
    ]);
  });
});
