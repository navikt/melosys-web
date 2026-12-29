import { test, expect } from "../../../recording/fixtures";
import { MenypanelMock, mockMenypanelEuEos } from "../../../mocks/menypanelMock";
import { MENYPUNKT, MenypanelArbeidsstederPage } from "../../../pages/behandling/menypanel-arbeidssteder.page";

/**
 * E2E-tester for landvelgerne i «Arbeidssted(er)» og «Arbeidsgiver/virksomhet» i menypanelet på en
 * EU/EØS-behandling (Arbeid i flere land).
 *
 * Landvelgerne var tidligere react-select og er byttet til Aksel Combobox med autocomplete (`Skjema.LandVelger`
 * med landkode, f.eks. «Sverige (SE)»). Menypanelet autolagrer mottatte opplysninger ved hver gyldig endring,
 * og testene verifiserer det som sendes i POST /api/mottatteopplysninger/{id}.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/menypanelMock.ts).
 */

const SEKSJON = {
  LAND: "Arbeidssted på land",
  OFFSHORE: "Arbeidssted offshore",
  SKIP: "Arbeidssted på skip",
  FLY: "Arbeidssted på fly",
};

const LAND = {
  SVERIGE: { navn: "Sverige", valg: "Sverige (SE)", søk: "Sver", kode: "SE" },
  DANMARK: { navn: "Danmark", valg: "Danmark (DK)", søk: "Danm", kode: "DK" },
  FINLAND: { navn: "Finland", valg: "Finland (FI)", søk: "Finl", kode: "FI" },
  ISLAND: { navn: "Island", valg: "Island (IS)", søk: "Isla", kode: "IS" },
  TYSKLAND: { navn: "Tyskland", valg: "Tyskland (DE)", søk: "Tysk", kode: "DE" },
  POLEN: { navn: "Polen", valg: "Polen (PL)", søk: "Pole", kode: "PL" },
};

const TOM_ADRESSE = {
  tilleggsnavn: null,
  gatenavn: null,
  husnummerEtasjeLeilighet: null,
  postboks: null,
  postnummer: null,
  poststed: null,
  region: null,
};

const TOMT_MARITIMT_ARBEID = {
  fartsomradeKode: null,
  flaggLandkode: null,
  innretningLandkode: null,
  territorialfarvann: null,
  innretningstype: null,
  yrke: null,
};

test.describe("Landvelgere i menypanelet", () => {
  let mock: MenypanelMock;
  let menypanel: MenypanelArbeidsstederPage;

  test.beforeEach(async ({ page }) => {
    mock = await mockMenypanelEuEos(page);
    menypanel = new MenypanelArbeidsstederPage(page);
    await menypanel.goto(mock.url);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("Arbeidssted på land: lagrer valgt land", async () => {
    await menypanel.åpne(MENYPUNKT.ARBEIDSSTEDER);
    await menypanel.leggTil("Legg til nytt arbeidssted på land");
    await menypanel.fyllInn("Navn på virksomhet", "Kontoret");
    await menypanel.velgLand("Land", LAND.SVERIGE.valg, LAND.SVERIGE.søk);
    await menypanel.lagre(SEKSJON.LAND);

    await menypanel.verifiserVisning(SEKSJON.LAND, "Kontoret");
    await expect
      .poll(() => mock.sistLagret()?.arbeidPaaLand, { message: "Lagret arbeidssted på land" })
      .toEqual({
        fysiskeArbeidssteder: [
          { virksomhetNavn: "Kontoret", adresse: { ...TOM_ADRESSE, landkode: LAND.SVERIGE.kode } },
        ],
        erFastArbeidssted: null,
        erHjemmekontor: null,
      });

    await menypanel.rediger(SEKSJON.LAND);
    await menypanel.verifiserLand("Land", LAND.SVERIGE.valg);
    await menypanel.fyllInn("Postnummer", "1".repeat(26));
    await menypanel.fyllInn("Navn på virksomhet", "Filialen");
    await menypanel.verifiserPostnummerfeil();
    await menypanel.fyllInn("Postnummer", "12345");
    await menypanel.lagre(SEKSJON.LAND);
    await expect
      .poll(() => mock.sistLagret()?.arbeidPaaLand)
      .toMatchObject({
        fysiskeArbeidssteder: [{ virksomhetNavn: "Filialen", adresse: { postnummer: "12345" } }],
      });
  });

  test("Arbeidssted offshore: lagrer lands sokkel", async () => {
    await menypanel.åpne(MENYPUNKT.ARBEIDSSTEDER);
    await menypanel.leggTil("Legg til nytt arbeidssted offshore");
    await menypanel.fyllInn("Navn på innretning", "Riggen");
    await menypanel.velgRadio("Type innretning", "Plattform eller annen fast innretning");
    await menypanel.velgLand("Lands sokkel", LAND.DANMARK.valg, LAND.DANMARK.søk);
    await menypanel.lagre(SEKSJON.OFFSHORE);

    await menypanel.verifiserVisning(SEKSJON.OFFSHORE, LAND.DANMARK.navn);
    await expect
      .poll(() => mock.sistLagret()?.maritimtArbeid, { message: "Lagret arbeidssted offshore" })
      .toEqual([
        {
          ...TOMT_MARITIMT_ARBEID,
          enhetNavn: "Riggen",
          innretningstype: "PLATTFORM",
          innretningLandkode: LAND.DANMARK.kode,
        },
      ]);

    await menypanel.rediger(SEKSJON.OFFSHORE);
    await menypanel.verifiserLand("Lands sokkel", LAND.DANMARK.valg);
  });

  test("Arbeidssted på skip: lagrer lands territorialfarvann og flaggstat", async () => {
    await menypanel.åpne(MENYPUNKT.ARBEIDSSTEDER);
    await menypanel.leggTil("Legg til nytt arbeidssted på skip");
    await menypanel.fyllInn("Navn på skip", "Ferja");
    await menypanel.velgRadio("Fartsområde", "Innenfor territorialfarvann");
    await menypanel.velgLand("Lands territorialfarvann", LAND.FINLAND.valg, LAND.FINLAND.søk);

    await menypanel.leggTil("Legg til nytt arbeidssted på skip");
    await menypanel.fyllInn("Navn på skip", "Tankeren", 1);
    await menypanel.velgRadio("Fartsområde", "Internasjonalt farvann", 1);
    await menypanel.velgLand("Flaggstat", LAND.ISLAND.valg, LAND.ISLAND.søk);
    await menypanel.lagre(SEKSJON.SKIP);

    await menypanel.verifiserVisning(SEKSJON.SKIP, LAND.FINLAND.navn);
    await menypanel.verifiserVisning(SEKSJON.SKIP, LAND.ISLAND.navn);
    await expect
      .poll(() => mock.sistLagret()?.maritimtArbeid, { message: "Lagrede arbeidssteder på skip" })
      .toEqual([
        {
          ...TOMT_MARITIMT_ARBEID,
          enhetNavn: "Ferja",
          fartsomradeKode: "INNENRIKS",
          territorialfarvann: LAND.FINLAND.kode,
        },
        {
          ...TOMT_MARITIMT_ARBEID,
          enhetNavn: "Tankeren",
          fartsomradeKode: "UTENRIKS",
          flaggLandkode: LAND.ISLAND.kode,
        },
      ]);

    await menypanel.rediger(SEKSJON.SKIP);
    await menypanel.verifiserLand("Lands territorialfarvann", LAND.FINLAND.valg);
    await menypanel.verifiserLand("Flaggstat", LAND.ISLAND.valg);
    await menypanel.slett(SEKSJON.SKIP, "Slett arbeidssted");
    await menypanel.lagre(SEKSJON.SKIP);
    await expect
      .poll(() => mock.sistLagret()?.maritimtArbeid)
      .toEqual([expect.objectContaining({ enhetNavn: "Tankeren", flaggLandkode: "IS" })]);
  });

  test("Arbeidssted på fly: lagrer hjemmebasens land og vanlig hjemmebase", async () => {
    await menypanel.åpne(MENYPUNKT.ARBEIDSSTEDER);
    await menypanel.leggTil("Legg til nytt arbeidssted på fly");
    await menypanel.fyllInn("Navn på hjemmebase", "Frankfurt");
    await menypanel.velgLand("Hjemmebasens land", LAND.TYSKLAND.valg, LAND.TYSKLAND.søk);
    await menypanel.velgRadio("Er dette hjemmebasen arbeidstakeren jobber fra til vanlig?", "Nei");
    await menypanel.fyllInn("Vanlig hjemmebase — navn", "Warszawa");
    await menypanel.velgLand("Vanlig hjemmebase — land", LAND.POLEN.valg, LAND.POLEN.søk);
    await menypanel.lagre(SEKSJON.FLY);

    await menypanel.verifiserVisning(SEKSJON.FLY, LAND.TYSKLAND.navn);
    await menypanel.verifiserVisning(SEKSJON.FLY, `Nei — Warszawa — ${LAND.POLEN.navn}`);
    await expect
      .poll(() => mock.sistLagret()?.luftfartBaser, { message: "Lagret arbeidssted på fly" })
      .toEqual([
        {
          hjemmebaseNavn: "Frankfurt",
          hjemmebaseLand: LAND.TYSKLAND.kode,
          typeFlyvninger: null,
          erVanligHjemmebase: false,
          vanligHjemmebaseNavn: "Warszawa",
          vanligHjemmebaseLand: LAND.POLEN.kode,
        },
      ]);

    await menypanel.rediger(SEKSJON.FLY);
    await menypanel.verifiserLand("Hjemmebasens land", LAND.TYSKLAND.valg);
    await menypanel.verifiserLand("Vanlig hjemmebase — land", LAND.POLEN.valg);
  });

  test("Arbeidsgiver i utlandet: lagrer land", async () => {
    await menypanel.åpne(MENYPUNKT.ARBEIDSGIVER_OG_VIRKSOMHET);
    // Første «Legg til arbeidsgiver» er arbeidsgiver i Norge
    await menypanel.leggTil("Legg til arbeidsgiver", 1);
    await menypanel.fyllInn("Navn på virksomheten", "Utenlandsk AB");
    await menypanel.velgLand("Land", LAND.SVERIGE.valg, LAND.SVERIGE.søk);
    await menypanel.lagre("Arbeidsgiver i utlandet: Utenlandsk AB");

    // Visningen av utenlandsk arbeidsgiver viser landkoden, ikke landnavnet
    await menypanel.verifiserVisning("Arbeidsgiver i utlandet: Utenlandsk AB", LAND.SVERIGE.kode, true);
    await expect
      .poll(() => mock.sistLagret()?.foretakUtland, { message: "Lagret arbeidsgiver i utlandet" })
      .toEqual([
        {
          uuid: expect.any(String),
          navn: "Utenlandsk AB",
          orgnr: null,
          selvstendigNaeringsvirksomhet: false,
          tilhorerSammeKonsern: null,
          adresse: { ...TOM_ADRESSE, landkode: LAND.SVERIGE.kode },
        },
      ]);

    await menypanel.rediger("Arbeidsgiver i utlandet: Utenlandsk AB");
    await menypanel.verifiserLand("Land", LAND.SVERIGE.valg);
  });
});
