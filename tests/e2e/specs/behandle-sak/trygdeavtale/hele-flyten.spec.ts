import { test, expect } from "../../../recording/fixtures";
import { TrygdeavtalePage } from "../../../pages/behandling/trygdeavtale.page";
import { mockTrygdeavtale, TrygdeavtaleMock } from "../../../mocks/trygdeavtaleMock";

/**
 * E2E-tester for hele trygdeavtale-flyten (Avtaleland, Yrkesaktiv), fra Inngang til «Fatt vedtak»,
 * med togglen melosys.avtaleland.forskuddsfakturering av og på (MELOSYS-8397).
 *
 * Testene verifiserer hvilke steg som vises, og hva som sendes i PUT- og POST-kallene mot API-mocken.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/trygdeavtaleMock.ts).
 */

const VURDERING = {
  virksomhet: "999999999",
  vedtak: "JA_FATTE_VEDTAK",
  bestemmelse: "CAN_ART6_2",
  tilleggsbestemmelse: "CAN_ART8",
};

const UTENLANDSK_TRYGDEMYNDIGHET = {
  rolle: "UTENLANDSK_TRYGDEMYNDIGHET",
  orgnr: null,
  aktørId: "",
  institusjonID: "CA",
};

const INNLEDNING = "Fritekst til innledning";
const BEGRUNNELSE = "Fritekst til begrunnelse";

/** Slik HTML-editoren lagrer fritekst */
const html = (tekst: string) => `<div class="ql-fritekst"><p>${tekst}</p></div>`;

const LOVVALGSPERIODER_PATH = "/api/lovvalgsperioder/";
const BEREGNING_PATH = "/trygdeavgift/beregning";

test.describe("Trygdeavtale - hele flyten", () => {
  let mock: TrygdeavtaleMock;
  let trygdeavtale: TrygdeavtalePage;

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test.beforeEach(({ page }) => {
    trygdeavtale = new TrygdeavtalePage(page);
  });

  test("uten forskuddsfakturering: perioden er i Vedtak, og melosys-web lagrer ikke lovvalgsperioden", async ({
    page,
  }) => {
    mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, forskuddsfakturering: false });
    await trygdeavtale.goto(mock.url);
    await trygdeavtale.bekreftInngang();
    await trygdeavtale.bekreftVirksomhet();
    await trygdeavtale.verifiserIngenPeriode();
    await trygdeavtale.bekreftBestemmelse();
    await trygdeavtale.bekreftFamilie();
    await trygdeavtale.verifiserStegliste(["Inngang", "Virksomhet", "Bestemmelse", "Familie", "Vedtak"]);

    await trygdeavtale.verifiserPeriode("01.01.2026", "31.12.2026");
    // Fritekst først: den lagres etter 2 sekunder med resultatet fra tastetrykket, så en ny til-dato rett før ville
    // blitt overskrevet.
    await trygdeavtale.skrivFritekst(INNLEDNING, "Innledning");
    await trygdeavtale.skrivFritekst(BEGRUNNELSE, "Begrunnelse");
    await expect.poll(() => mock.flytLagringer.at(-1)?.begrunnelseFritekst).toBe(html("Begrunnelse"));
    await trygdeavtale.endreTilDato("30.06.2026");
    await trygdeavtale.verifiserPeriode("01.01.2026", "30.06.2026");
    await expect
      .poll(() => mock.flytLagringer.at(-1))
      .toMatchObject({
        ...VURDERING,
        lovvalgsperiodeFom: "2026-01-01",
        lovvalgsperiodeTom: "2026-06-30",
        innledningFritekst: html("Innledning"),
        begrunnelseFritekst: html("Begrunnelse"),
      });
    await trygdeavtale.fattVedtak();

    expect(mock.flytLagringer.filter((resultat) => resultat.erTrygdeavgiftGyldig === true)).toEqual([]);
    expect(
      mock.kall.filter(({ method, path }) => method !== "GET" && path.startsWith(LOVVALGSPERIODER_PATH)),
      "melosys-web skal ikke lagre lovvalgsperioden når togglen er av",
    ).toEqual([]);
    expect(mock.kall.filter(({ path }) => path.endsWith(BEREGNING_PATH))).toEqual([]);
    expect(mock.fattetVedtak()).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      innledningFritekst: html("Innledning"),
      begrunnelseFritekst: html("Begrunnelse"),
      ektefelleFritekst: null,
      barnFritekst: null,
      vedtakstype: "FØRSTEGANGSVEDTAK",
      kopiMottakere: [UTENLANDSK_TRYGDEMYNDIGHET],
      nyVurderingBakgrunn: null,
    });
  });

  test("med forskuddsfakturering: perioden er i Bestemmelse, og trygdeavgiften beregnes før Familie og Vedtak", async ({
    page,
  }) => {
    mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, forskuddsfakturering: true });
    await trygdeavtale.goto(mock.url);
    await trygdeavtale.bekreftInngang();
    await trygdeavtale.bekreftVirksomhet();
    await trygdeavtale.verifiserPeriode("01.01.2026", "31.12.2026");
    await trygdeavtale.bekreftBestemmelseTilTrygdeavgift();

    await trygdeavtale.velgSkattepliktig(false);
    await trygdeavtale.leggInnArbeidsinntektOgVentPåBeregning("50000");
    await trygdeavtale.verifiserBeregnetAvgift("01.01.2026 - 31.12.2026 Full dekning Arbeidsinntekt 7.6 3800 nkr");
    await expect.poll(() => mock.flytLagringer.at(-1)?.erTrygdeavgiftGyldig).toBe(true);
    await trygdeavtale.bekreftTrygdeavgift();
    await trygdeavtale.bekreftFamilie();
    await trygdeavtale.verifiserStegliste([
      "Inngang",
      "Virksomhet",
      "Bestemmelse",
      "Trygdeavgift",
      "Familie",
      "Vedtak",
    ]);
    await trygdeavtale.verifiserIngenPeriode();

    await trygdeavtale.skrivFritekst(INNLEDNING, "Innledning");
    await trygdeavtale.skrivFritekst(BEGRUNNELSE, "Begrunnelse");
    await expect
      .poll(() => mock.flytLagringer.at(-1))
      .toMatchObject({
        ...VURDERING,
        lovvalgsperiodeFom: "2026-01-01",
        lovvalgsperiodeTom: "2026-12-31",
        erTrygdeavgiftGyldig: true,
        innledningFritekst: html("Innledning"),
        begrunnelseFritekst: html("Begrunnelse"),
      });
    await trygdeavtale.fattVedtak();

    expect(
      mock.kall.filter(({ method, path }) => method === "POST" && path.startsWith(LOVVALGSPERIODER_PATH)),
      "Lovvalgsperioden lagres én gang når perioden ikke endres",
    ).toEqual([
      expect.objectContaining({
        body: [
          expect.objectContaining({
            fomDato: "2026-01-01",
            tomDato: "2026-12-31",
            lovvalgsbestemmelse: "CAN_ART6_2",
            tilleggBestemmelse: "CAN_ART8",
            lovvalgsland: "NO",
            innvilgelsesResultat: "INNVILGET",
            trygdeDekning: "FULL_DEKNING_FTRL",
            medlemskapstype: "PLIKTIG",
          }),
        ],
      }),
    ]);
    expect(mock.kall.filter(({ method, path }) => method === "PUT" && path.endsWith(BEREGNING_PATH))).toEqual([
      expect.objectContaining({
        body: {
          skatteforholdsperioder: [
            { fomDato: "2026-01-01", tomDato: "2026-12-31", skatteplikttype: "IKKE_SKATTEPLIKTIG" },
          ],
          inntektskilder: [
            {
              type: "ARBEIDSINNTEKT",
              arbeidsgiversavgiftBetales: false,
              avgiftspliktigInntekt: "50000",
              fomDato: "2026-01-01",
              tomDato: "2026-12-31",
              erMaanedsbelop: true,
            },
          ],
        },
      }),
    ]);
    expect(mock.fattetVedtak()).toEqual({
      behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
      innledningFritekst: html("Innledning"),
      begrunnelseFritekst: html("Begrunnelse"),
      ektefelleFritekst: null,
      barnFritekst: null,
      vedtakstype: "FØRSTEGANGSVEDTAK",
      kopiMottakere: [UTENLANDSK_TRYGDEMYNDIGHET],
      nyVurderingBakgrunn: null,
    });
  });
});
