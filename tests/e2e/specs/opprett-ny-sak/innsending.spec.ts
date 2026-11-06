import { test, expect } from "../../recording/fixtures";
import { OpprettNySakPage } from "../../pages/opprett-ny-sak/opprett-ny-sak.page";
import { OpprettSakLandPage } from "../../pages/opprett-ny-sak/opprett-sak-land.page";
import { BRUKER_ID, mockOpprettSak, OpprettSakMock, ORGNR, SAKSNUMMER } from "../../mocks/opprettSakMock";

/**
 * E2E-tester for hva «Opprett ny behandling» sender: POST /api/fagsaker (ny sak) og
 * POST /api/fagsaker/{saksnummer}/behandlinger (ny behandling på eksisterende sak).
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/opprettSakMock.ts).
 */

const UTSENDT_ARBEIDSTAKER = "Utsendt arbeidstaker / skip / direkte til artikkel 16";

test.describe("Opprett ny sak/behandling - innsending", () => {
  let mock: OpprettSakMock;
  let opprettNySak: OpprettNySakPage;
  let landvalg: OpprettSakLandPage;

  test.beforeEach(({ page }) => {
    opprettNySak = new OpprettNySakPage(page);
    landvalg = new OpprettSakLandPage(page);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("ny sak for bruker sender alle utfylte felt", async ({ page }) => {
    mock = await mockOpprettSak(page);
    await landvalg.gåTilLandvalg(mock.url, BRUKER_ID, UTSENDT_ARBEIDSTAKER);
    await landvalg.settPeriode("01.01.2027", "31.12.2027");
    await landvalg.velg("Sverige", "sve");
    await opprettNySak.setMottaksdato("15.10.2026");
    await opprettNySak.leggIMineOppgaver();
    await opprettNySak.klikkOpprettNyBehandling();

    await expect.poll(mock.opprettetSak).toEqual({
      hovedpart: "BRUKER",
      brukerID: BRUKER_ID,
      virksomhetOrgnr: null,
      sakstype: "EU_EOS",
      sakstema: "MEDLEMSKAP_LOVVALG",
      behandlingstema: "UTSENDT_ARBEIDSTAKER",
      behandlingstype: "FØRSTEGANG",
      skalTilordnes: true,
      mottaksdato: "2026-10-15",
      behandlingsaarsakType: "SØKNAD",
      soknadDto: {
        periode: { fom: "2027-01-01", tom: "2027-12-31" },
        land: { landkoder: ["SE"], flereLandUkjentHvilke: false },
      },
    });
  });

  test("fritekst som årsak sendes bare når Fritekst er valgt", async ({ page }) => {
    mock = await mockOpprettSak(page);
    await landvalg.gåTilLandvalg(mock.url, BRUKER_ID, UTSENDT_ARBEIDSTAKER);
    await landvalg.velg("Sverige", "sve");
    await opprettNySak.velgBehandlingsaarsak("Fritekst (Maks 25 tegn)");
    await opprettNySak.skrivAarsakFritekst("Telefon fra bruker");
    await opprettNySak.klikkOpprettNyBehandling();

    await expect
      .poll(mock.opprettetSak)
      .toMatchObject({ behandlingsaarsakType: "FRITEKST", behandlingsaarsakFritekst: "Telefon fra bruker" });

    mock = await mockOpprettSak(page);
    await landvalg.gåTilLandvalg(mock.url, BRUKER_ID, UTSENDT_ARBEIDSTAKER);
    await landvalg.velg("Sverige", "sve");
    await opprettNySak.velgBehandlingsaarsak("Fritekst (Maks 25 tegn)");
    await opprettNySak.skrivAarsakFritekst("Telefon fra bruker");
    await opprettNySak.velgBehandlingsaarsak("Søknad");
    await opprettNySak.klikkOpprettNyBehandling();

    await expect.poll(mock.opprettetSak).toMatchObject({ behandlingsaarsakType: "SØKNAD" });
    expect(mock.opprettetSak()).not.toHaveProperty("behandlingsaarsakFritekst");
  });

  test("ny sak for virksomhet sender orgnr og ikke bruker", async ({ page }) => {
    mock = await mockOpprettSak(page);
    await page.goto(mock.url);
    await opprettNySak.fyllInnBrukerId(BRUKER_ID);
    await opprettNySak.velgVirksomhet();
    await opprettNySak.fyllInnOrganisasjonsnummer(ORGNR);
    await opprettNySak.velgSakstype("EU/EØS-land");
    await opprettNySak.velgSakstema("Medlemskap og lovvalg");
    await opprettNySak.velgBehandlingstema("Virksomhet");
    await opprettNySak.velgBehandlingstype("Henvendelse");
    await opprettNySak.velgBehandlingsaarsak("Henvendelse");
    await opprettNySak.setMottaksdato("15.10.2026");
    await opprettNySak.klikkOpprettNyBehandling();

    await expect.poll(mock.opprettetSak).toEqual({
      hovedpart: "VIRKSOMHET",
      brukerID: null,
      virksomhetOrgnr: ORGNR,
      sakstype: "EU_EOS",
      sakstema: "MEDLEMSKAP_LOVVALG",
      behandlingstema: "VIRKSOMHET",
      behandlingstype: "HENVENDELSE",
      skalTilordnes: false,
      mottaksdato: "2026-10-15",
      behandlingsaarsakType: "HENVENDELSE",
      soknadDto: {
        periode: { fom: null, tom: null },
        land: { landkoder: [], flereLandUkjentHvilke: false },
      },
    });
  });

  test("ny behandling på eksisterende sak", async ({ page }) => {
    mock = await mockOpprettSak(page, { eksisterendeSak: true });
    await page.goto(mock.url);
    await opprettNySak.fyllInnBrukerId(BRUKER_ID);
    await opprettNySak.velgKnyttTilEksisterendeSak();
    await opprettNySak.velgEksisterendeSak(SAKSNUMMER);
    await opprettNySak.velgBehandlingstypeForEksisterendeSak("Ny vurdering");
    await opprettNySak.velgBehandlingsaarsak("Søknad");
    await opprettNySak.setMottaksdato("15.10.2026");
    await opprettNySak.klikkOpprettNyBehandling();

    await expect.poll(mock.opprettetBehandling).toEqual({
      saksnummer: SAKSNUMMER,
      body: {
        behandlingstema: "YRKESAKTIV",
        behandlingstype: "NY_VURDERING",
        skalTilordnes: false,
        mottaksdato: "2026-10-15",
        behandlingsaarsakType: "SØKNAD",
      },
    });
    expect(mock.opprettetSak()).toBeNull();
  });
});
