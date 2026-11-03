import { test, expect } from "../../../recording/fixtures";
import { TrygdeavtalePage } from "../../../pages/behandling/trygdeavtale.page";
import { mockTrygdeavtale, Resultat, TrygdeavtaleMock } from "../../../mocks/trygdeavtaleMock";

/**
 * E2E-tester for stegene Familie og Vedtak i trygdeavtale-behandling (Avtaleland).
 *
 * Testene verifiserer forhåndsutfylling og hva som sendes i PUT /trygdeavtale-flyt/{id} (resultat)
 * og POST /api/saksflyt/vedtak/{id}/fatt.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/trygdeavtaleMock.ts).
 */

const VURDERING = {
  virksomhet: "999999999",
  vedtak: "JA_FATTE_VEDTAK",
  bestemmelse: "CAN_ART6_2",
  tilleggsbestemmelse: "CAN_ART8",
};

const BARN_1 = { navn: "Liten Karaffel", uuid: "b1a7c0de-0000-4000-8000-000000000001" };
const BARN_2 = { navn: "Minste Karaffel", uuid: "b1a7c0de-0000-4000-8000-000000000002" };
const EKTEFELLE = { navn: "Stor Karaffel", uuid: "e7e7e7e7-0000-4000-8000-000000000003" };

const BARN_FRITEKST = "Fritekst til avsnitt om barn i vedtaksbrev";
const EKTEFELLE_FRITEKST = "Fritekst til avsnitt om ektefelle/samboer i vedtaksbrev";
const INNLEDNING = "Fritekst til innledning";
const BEGRUNNELSE = "Fritekst til begrunnelse";

const IKKE_SOEKERS_BARN = { tekst: "Barnet er ikke søkerens eget", kode: "IKKE_SOEKERS_BARN" };
const EGEN_INNTEKT = { tekst: "Ektefelle/samboer har egen inntekt", kode: "EGEN_INNTEKT" };

/** Slik HTML-editoren lagrer fritekst */
const html = (tekst: string) => `<div class="ql-fritekst"><p>${tekst}</p></div>`;

const LAGRET_FAMILIE: Partial<Resultat> = {
  barn: [
    {
      uuid: BARN_1.uuid,
      omfattet: false,
      begrunnelseKode: IKKE_SOEKERS_BARN.kode,
      begrunnelseFritekst: html("Om barn"),
    },
    { uuid: BARN_2.uuid, omfattet: true, begrunnelseKode: null, begrunnelseFritekst: null },
  ],
  ektefelle: {
    uuid: EKTEFELLE.uuid,
    omfattet: false,
    begrunnelseKode: EGEN_INNTEKT.kode,
    begrunnelseFritekst: html("Om ektefelle"),
  },
};

const UTENLANDSK_TRYGDEMYNDIGHET = {
  rolle: "UTENLANDSK_TRYGDEMYNDIGHET",
  orgnr: null,
  aktørId: "",
  institusjonID: "CA",
};
const ARBEIDSGIVER = { rolle: "ARBEIDSGIVER", orgnr: "999999999", aktørId: "", institusjonID: null };

const vent = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.describe("Trygdeavtale - Familie og Vedtak", () => {
  let mock: TrygdeavtaleMock;
  let trygdeavtale: TrygdeavtalePage;

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test.beforeEach(({ page }) => {
    trygdeavtale = new TrygdeavtalePage(page);
  });

  test.describe("Familie", () => {
    test("uten familiemedlemmer kan man gå rett videre", async ({ page }) => {
      mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();

      await trygdeavtale.verifiserIngenFamilie();
      await trygdeavtale.verifiserKanFortsette();
      await trygdeavtale.bekreftFamilie();
    });

    test("lagrer vurdering, begrunnelse og fritekst for barn og ektefelle", async ({ page }) => {
      mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING, familie: true });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();
      await trygdeavtale.verifiserKanIkkeFortsette();

      await trygdeavtale.velgOmfattet(BARN_1.navn, false);
      await trygdeavtale.velgBegrunnelse(BARN_1.navn, IKKE_SOEKERS_BARN.tekst);
      await trygdeavtale.skrivFritekst(BARN_FRITEKST, "Om barn");
      await trygdeavtale.velgOmfattet(BARN_2.navn, true);
      await trygdeavtale.verifiserKanIkkeFortsette();

      await trygdeavtale.velgOmfattet(EKTEFELLE.navn, false);
      await trygdeavtale.velgBegrunnelse(EKTEFELLE.navn, EGEN_INNTEKT.tekst);
      await trygdeavtale.skrivFritekst(EKTEFELLE_FRITEKST, "Om ektefelle");

      await expect
        .poll(() => {
          const { barn, ektefelle } = mock.flytLagringer.at(-1) ?? {};
          return { barn, ektefelle };
        })
        .toEqual({
          barn: [
            { ...LAGRET_FAMILIE.barn![0] },
            { uuid: BARN_2.uuid, omfattet: true, begrunnelseKode: null, begrunnelseFritekst: html("Om barn") },
          ],
          ektefelle: LAGRET_FAMILIE.ektefelle,
        });
      await trygdeavtale.verifiserKanFortsette();
      await trygdeavtale.bekreftFamilie();
    });

    test("viser lagret vurdering og skjuler begrunnelse og fritekst ved «Ja»", async ({ page }) => {
      mock = await mockTrygdeavtale(page, {
        utfylt: true,
        resultat: { ...VURDERING, ...LAGRET_FAMILIE },
        familie: true,
      });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();

      await trygdeavtale.verifiserFamiliemedlem(BARN_1.navn, { omfattet: false, begrunnelse: IKKE_SOEKERS_BARN.tekst });
      await trygdeavtale.verifiserFamiliemedlem(BARN_2.navn, { omfattet: true });
      await trygdeavtale.verifiserFamiliemedlem(EKTEFELLE.navn, { omfattet: false, begrunnelse: EGEN_INNTEKT.tekst });
      await trygdeavtale.verifiserFritekst(BARN_FRITEKST, "Om barn");
      await trygdeavtale.verifiserFritekst(EKTEFELLE_FRITEKST, "Om ektefelle");
      await trygdeavtale.verifiserKanFortsette();

      await vent(1000);
      const antallLagringer = mock.flytLagringer.length;
      await vent(1500);
      expect(mock.flytLagringer.length, "Flyten lagres ikke i løkke").toBe(antallLagringer);

      await trygdeavtale.velgOmfattet(EKTEFELLE.navn, true);
      await trygdeavtale.verifiserFritekstSkjult(EKTEFELLE_FRITEKST);
      await expect.poll(() => mock.flytLagringer.at(-1)?.ektefelle?.omfattet).toBe(true);
    });

    test("viser og sender fritekst om barn når første barn er omfattet", async ({ page }) => {
      mock = await mockTrygdeavtale(page, {
        utfylt: true,
        resultat: {
          ...VURDERING,
          barn: [
            { uuid: BARN_1.uuid, omfattet: true, begrunnelseKode: null, begrunnelseFritekst: null },
            {
              uuid: BARN_2.uuid,
              omfattet: false,
              begrunnelseKode: IKKE_SOEKERS_BARN.kode,
              begrunnelseFritekst: html("Om barn"),
            },
          ],
          ektefelle: LAGRET_FAMILIE.ektefelle,
        },
        familie: true,
      });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();

      await trygdeavtale.verifiserFritekst(BARN_FRITEKST, "Om barn");
      await trygdeavtale.bekreftFamilie();
      await trygdeavtale.fattVedtak();

      expect(mock.fattetVedtak()?.barnFritekst).toBe(html("Om barn"));
    });
  });

  test.describe("Vedtak", () => {
    test("lagrer fritekster og endret til-dato i flyten", async ({ page }) => {
      mock = await mockTrygdeavtale(page, { utfylt: true, resultat: VURDERING });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();
      await trygdeavtale.bekreftFamilie();
      await trygdeavtale.verifiserPeriode("01.01.2026", "31.12.2026");

      await trygdeavtale.skrivFritekst(INNLEDNING, "Innledning");
      await trygdeavtale.skrivFritekst(BEGRUNNELSE, "Begrunnelse");
      await expect
        .poll(() => {
          const { innledningFritekst, begrunnelseFritekst } = mock.flytLagringer.at(-1) ?? {};
          return { innledningFritekst, begrunnelseFritekst };
        })
        .toEqual({ innledningFritekst: html("Innledning"), begrunnelseFritekst: html("Begrunnelse") });

      await trygdeavtale.endreTilDato("30.06.2026");
      await expect
        .poll(() => {
          const { lovvalgsperiodeFom, lovvalgsperiodeTom } = mock.flytLagringer.at(-1) ?? {};
          return { lovvalgsperiodeFom, lovvalgsperiodeTom };
        })
        .toEqual({ lovvalgsperiodeFom: "2026-01-01", lovvalgsperiodeTom: "2026-06-30" });
      await trygdeavtale.verifiserPeriode("01.01.2026", "30.06.2026");
    });

    test("fatt vedtak sender fritekster fra familie og vedtak, uten kopi til arbeidsgiver for artikkel 6 nr. 2", async ({
      page,
    }) => {
      mock = await mockTrygdeavtale(page, {
        utfylt: true,
        resultat: { ...VURDERING, ...LAGRET_FAMILIE },
        familie: true,
      });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();
      await trygdeavtale.bekreftFamilie();

      await trygdeavtale.skrivFritekst(INNLEDNING, "Innledning");
      await trygdeavtale.skrivFritekst(BEGRUNNELSE, "Begrunnelse");
      await trygdeavtale.verifiserKanFatteVedtak();
      await trygdeavtale.verifiserKopiTilArbeidsgiver(null);
      await trygdeavtale.fattVedtak();

      expect(mock.fattetVedtak()).toEqual({
        behandlingsresultatTypeKode: "FASTSATT_LOVVALGSLAND",
        innledningFritekst: html("Innledning"),
        begrunnelseFritekst: html("Begrunnelse"),
        ektefelleFritekst: html("Om ektefelle"),
        barnFritekst: html("Om barn"),
        vedtakstype: "FØRSTEGANGSVEDTAK",
        kopiMottakere: [UTENLANDSK_TRYGDEMYNDIGHET],
        nyVurderingBakgrunn: null,
      });
    });

    test("fatt vedtak sender kopi til arbeidsgiver for artikkel 7", async ({ page }) => {
      mock = await mockTrygdeavtale(page, {
        utfylt: true,
        resultat: { ...VURDERING, bestemmelse: "CAN_ART7", tilleggsbestemmelse: null },
      });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();
      await trygdeavtale.bekreftFamilie();

      await trygdeavtale.verifiserKopiTilArbeidsgiver(true);
      await trygdeavtale.fattVedtak();

      expect(mock.fattetVedtak()).toMatchObject({
        innledningFritekst: null,
        begrunnelseFritekst: null,
        ektefelleFritekst: null,
        barnFritekst: null,
        kopiMottakere: [UTENLANDSK_TRYGDEMYNDIGHET, ARBEIDSGIVER],
      });
    });

    test("fatt vedtak uten kopi til arbeidsgiver når den er valgt bort", async ({ page }) => {
      mock = await mockTrygdeavtale(page, {
        utfylt: true,
        resultat: { ...VURDERING, bestemmelse: "CAN_ART7", tilleggsbestemmelse: null },
      });
      await trygdeavtale.goto(mock.url);
      await trygdeavtale.gåTilFamilie();
      await trygdeavtale.bekreftFamilie();

      await trygdeavtale.velgKopiTilArbeidsgiver(false);
      await trygdeavtale.fattVedtak();

      expect(mock.fattetVedtak()?.kopiMottakere).toEqual([UTENLANDSK_TRYGDEMYNDIGHET]);
    });
  });
});
