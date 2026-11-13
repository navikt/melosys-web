import { test, expect } from "../../recording/fixtures";
import { JournalforingPage } from "../../pages/journalforing/journalforing.page";
import {
  AKTIV_SAK,
  AVSLUTTET_SAK,
  JOURNALPOST_ID,
  JournalforingMock,
  mockJournalforing,
  OPPGAVE_ID,
} from "../../mocks/journalforingMock";
import { BRUKER_ID, ORGNR } from "../../mocks/opprettSakMock";

/**
 * E2E-tester for hva journalføring sender til POST /api/journalforing/{opprett,knytt,nyvurdering,sed}.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/journalforingMock.ts).
 */

const BRUKER_NAVN = "KARAFFEL TRIVIELL";
const VIRKSOMHET_NAVN = "Ståles Stål AS";
const UTSENDT_ARBEIDSTAKER = "Utsendt arbeidstaker / skip / direkte til artikkel 16";
const MÅ_VELGE_SAK = "Velg hvilken sak du ønsker å knytte journalføringen mot";
const DU_MÅ_LAGRE_TITTEL = "Du må lagre tittel på hoveddokument";

const FELLES = {
  brukerID: BRUKER_ID,
  virksomhetOrgnr: null,
  hoveddokument: {
    dokumentID: "634206",
    tittel: "Tittel til Dokument",
    logiskeVedlegg: ["Logisk vedlegg til Dokument"],
  },
  journalpostID: JOURNALPOST_ID,
  oppgaveID: OPPGAVE_ID,
  vedlegg: [{ dokumentID: "188940", tittel: "Vedlegg til Dokument", logiskeVedlegg: [] }],
  skalTilordnes: false,
  mottattDato: "2026-11-10",
  forvaltningsmeldingMottaker: "INGEN",
  avsenderID: BRUKER_ID,
  avsenderNavn: BRUKER_NAVN,
  avsenderType: "PERSON",
};

test.describe("Journalføring", () => {
  let mock: JournalforingMock;
  let journalforing: JournalforingPage;

  test.beforeEach(({ page }) => {
    journalforing = new JournalforingPage(page);
  });

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test.describe("Ny sak", () => {
    test("sender sak, periode, land og forvaltningsmelding", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgOpprettNySak();
      await journalforing.velgSakstype("EU/EØS-land");
      await journalforing.velgSakstema("Medlemskap og lovvalg");
      await journalforing.velgBehandlingstema(UTSENDT_ARBEIDSTAKER);
      await journalforing.verifiserBehandlingstype("Førstegangsbehandling");
      await journalforing.settPeriode("01.01.2027", "31.12.2027");
      await journalforing.velgLand("Sverige", "sve");
      await journalforing.velgForvaltningsmelding(false);
      await journalforing.leggIMineOppgaver();
      await journalforing.journalfør();

      expect(mock.journalfort(), "Payload til opprett").toEqual({
        endepunkt: "opprett",
        body: {
          ...FELLES,
          skalTilordnes: true,
          behandlingstemaKode: "UTSENDT_ARBEIDSTAKER",
          behandlingstypeKode: "FØRSTEGANG",
          fagsak: {
            sakstype: "EU_EOS",
            sakstema: "MEDLEMSKAP_LOVVALG",
            soknadsperiode: { fom: "2027-01-01", tom: "2027-12-31" },
            land: { landkoder: ["SE"], flereLandUkjentHvilke: false },
          },
        },
      });
    });

    test("på virksomhet sender orgnr og ikke bruker", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgJournalforingGjelder("Virksomhet");
      await journalforing.fyllInnOrgnr(ORGNR);
      await journalforing.verifiserNavn(VIRKSOMHET_NAVN);
      await journalforing.velgOpprettNySak();
      await journalforing.velgSakstype("EU/EØS-land");
      await journalforing.velgSakstema("Medlemskap og lovvalg");
      await journalforing.velgBehandlingstema("Virksomhet");
      await journalforing.velgBehandlingstype("Henvendelse");
      await journalforing.journalfør();

      expect(mock.journalfort(), "Payload til opprett").toEqual({
        endepunkt: "opprett",
        body: {
          ...FELLES,
          brukerID: null,
          virksomhetOrgnr: ORGNR,
          avsenderID: ORGNR,
          avsenderNavn: VIRKSOMHET_NAVN,
          avsenderType: "ORGANISASJON",
          behandlingstemaKode: "VIRKSOMHET",
          behandlingstypeKode: "HENVENDELSE",
          fagsak: {
            sakstype: "EU_EOS",
            sakstema: "MEDLEMSKAP_LOVVALG",
            soknadsperiode: { fom: null, tom: null },
            land: { landkoder: [], flereLandUkjentHvilke: false },
          },
        },
      });
    });
  });

  test.describe("Eksisterende sak", () => {
    test("avsluttet sak med ny behandling sender nyvurdering", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgSak(AVSLUTTET_SAK);
      await journalforing.velgOpprettBehandling(true);
      await journalforing.velgBehandlingstypeForSak("Ny vurdering");
      await journalforing.journalfør();

      expect(mock.journalfort(), "Payload til nyvurdering").toEqual({
        endepunkt: "nyvurdering",
        body: {
          ...FELLES,
          saksnummer: AVSLUTTET_SAK,
          forvaltningsmeldingMottaker: "BRUKER",
          behandlingstemaKode: "YRKESAKTIV",
          behandlingstypeKode: "NY_VURDERING",
        },
      });
    });

    test("avsluttet sak uten ny behandling sender knytt", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgSak(AVSLUTTET_SAK);
      await journalforing.velgOpprettBehandling(false);
      await journalforing.journalfør();

      expect(mock.journalfort(), "Payload til knytt").toEqual({
        endepunkt: "knytt",
        body: { ...FELLES, saksnummer: AVSLUTTET_SAK, ingenVurdering: true },
      });
    });

    test("aktiv sak sender knytt med vurder dokument", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgSak(AKTIV_SAK);
      await journalforing.verifiserVurderDokument(true);
      await journalforing.journalfør();

      expect(mock.journalfort(), "Payload til knytt").toEqual({
        endepunkt: "knytt",
        body: { ...FELLES, saksnummer: AKTIV_SAK, ingenVurdering: false },
      });
    });

    test("aktiv sak uten vurder dokument sender ingenVurdering", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgSak(AKTIV_SAK);
      await journalforing.settVurderDokument(false);
      await journalforing.journalfør();

      expect(mock.journalfort(), "Payload til knytt").toEqual({
        endepunkt: "knytt",
        body: { ...FELLES, saksnummer: AKTIV_SAK, ingenVurdering: true },
      });
    });
  });

  test.describe("Avsender", () => {
    test("annen virksomhet sender orgnr, navn og type", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgAvsender("Annen person eller virksomhet");
      await journalforing.fyllInnAvsenderIdent(ORGNR);
      await journalforing.verifiserNavn(VIRKSOMHET_NAVN);
      await journalforing.velgSak(AKTIV_SAK);
      await journalforing.journalfør();

      expect(mock.journalfort()?.body, "Avsender i payload").toMatchObject({
        avsenderID: ORGNR,
        avsenderNavn: VIRKSOMHET_NAVN,
        avsenderType: "ORGANISASJON",
      });
    });

    test("utenlandsk trygdemyndighet sender land og navn", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgAvsender("Utenlandsk trygdemyndighet");
      await journalforing.velgAvsenderLand("Sverige");
      await journalforing.velgSak(AKTIV_SAK);
      await journalforing.journalfør();

      expect(mock.journalfort()?.body, "Avsender i payload").toMatchObject({
        avsenderID: "SE",
        avsenderNavn: "Trygdemyndighet i Sverige",
        avsenderType: "UTENLANDSK_TRYGDEMYNDIGHET",
      });
    });

    test("fritekst sender navnet uten ID og type", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgAvsender("Fritekst");
      await journalforing.skrivAvsenderFritekst("Advokat Hansen");
      await journalforing.velgSak(AKTIV_SAK);
      await journalforing.journalfør();

      expect(mock.journalfort()?.body, "Avsender i payload").toMatchObject({
        avsenderID: null,
        avsenderNavn: "Advokat Hansen",
        avsenderType: null,
      });
    });
  });

  test("endrede titler og logiske vedlegg sendes", async ({ page }) => {
    mock = await mockJournalforing(page);
    await journalforing.gåTil(mock.url);
    await journalforing.redigerTittel("Tittel til Dokument", "Søknad om A1");
    await journalforing.redigerTittel("Logisk vedlegg til Dokument", "Lønnsslipp");
    await journalforing.leggTilLogiskVedlegg("Arbeidsavtale");
    await journalforing.leggTilLogiskVedlegg("Skal slettes");
    await journalforing.slettLogiskVedlegg("Skal slettes");
    await journalforing.redigerTittel("Vedlegg til Dokument", "Arbeidskontrakt");
    await journalforing.velgSak(AKTIV_SAK);
    await journalforing.journalfør();

    expect(mock.journalfort()?.body, "Dokumenter i payload").toMatchObject({
      hoveddokument: { dokumentID: "634206", tittel: "Søknad om A1", logiskeVedlegg: ["Lønnsslipp", "Arbeidsavtale"] },
      vedlegg: [{ dokumentID: "188940", tittel: "Arbeidskontrakt", logiskeVedlegg: [] }],
    });
  });

  test.describe("Validering", () => {
    test("krever valgt sak", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.journalførMedFeil(MÅ_VELGE_SAK);
      expect(mock.journalfort(), "Ingenting skal sendes").toBeNull();
    });

    test("krever at tittel under redigering er lagret", async ({ page }) => {
      mock = await mockJournalforing(page);
      await journalforing.gåTil(mock.url);
      await journalforing.velgSak(AKTIV_SAK);
      await journalforing.redigerTittel("Tittel til Dokument", "Søknad om A1", false);
      await journalforing.journalførMedFeil(DU_MÅ_LAGRE_TITTEL);
      expect(mock.journalfort(), "Ingenting skal sendes").toBeNull();
    });
  });

  test("SED sender bruker, journalpost og oppgave", async ({ page }) => {
    mock = await mockJournalforing(page, { sed: true });
    await journalforing.gåTilSed(mock.url);
    await journalforing.verifiserNavn("Deutsche Rentenversicherung");
    await journalforing.verifiserNavn(UTSENDT_ARBEIDSTAKER);
    await journalforing.journalfør();

    expect(mock.journalfort(), "Payload til sed").toEqual({
      endepunkt: "sed",
      body: { brukerID: BRUKER_ID, journalpostID: JOURNALPOST_ID, oppgaveID: OPPGAVE_ID },
    });
  });
});
