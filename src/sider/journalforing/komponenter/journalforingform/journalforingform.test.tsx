import { describe, it, expect, vi, beforeEach, Mock } from "vitest";
import { FieldValues } from "react-hook-form";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../melosyskodeverk";
import { FagsakOppsummering } from "../../../../services/modules/types";

import Journalforingform from "./journalforingform";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { Journalpost } from "../../journalforingPayload";

const { EU_EOS, TRYGDEAVTALE, FTRL } = MKV.Terms.sakstyper;
const { MEDLEMSKAP_LOVVALG, UNNTAK, TRYGDEAVGIFT } = MKV.Terms.sakstemaer;
const { ANMODNING_OM_UNNTAK_HOVEDREGEL, PENSJONIST, IKKE_YRKESAKTIV } = MKV.Terms.behandlinger.behandlingstema;
const { FØRSTEGANG, NY_VURDERING, HENVENDELSE, KLAGE } = MKV.Terms.behandlinger.behandlingstyper;
const YRKESAKTIV = "Yrkesaktiv";

const BRUKER_ID = "30856910039";
const BRUKER_NAVN = "KARAFFEL TRIVIELL";

const lagFagsak = (saksnummer: string, saksstatus: string): FagsakOppsummering =>
  ({
    saksnummer,
    navn: "TRIVIELL KARAFFEL",
    sakstema: { kode: "MEDLEMSKAP_LOVVALG", term: "Medlemskap og lovvalg" },
    sakstype: { kode: "EU_EOS", term: "EU/EØS-land" },
    saksstatus: { kode: saksstatus, term: saksstatus },
    opprettetDato: "2023-12-11T13:09:26.055301Z",
    behandlingOversikter: [
      {
        behandlingID: Number(saksnummer.replace("MEL-", "")),
        behandlingsstatus: { kode: "AVSLUTTET", term: "Behandlingen er avsluttet" },
        behandlingstype: { kode: "FØRSTEGANG", term: "Førstegangsbehandling" },
        behandlingstema: { kode: "PENSJONIST", term: "Pensjonist/uføretrygdet" },
        soknadsperiode: null,
        opprettetDato: "2023-12-11T13:09:26.064138Z",
        behandlingsresultattype: { kode: "FASTSATT_LOVVALGSLAND", term: "Lovvalgsland er fastsatt" },
        svarFrist: null,
      },
    ],
    periode: { fom: "2024-05-01", tom: "2024-05-15" },
    hovedpartRolle: "BRUKER",
  }) as unknown as FagsakOppsummering;

const fagsakListe = [
  lagFagsak("MEL-23", "LOVVALG_AVKLART"),
  lagFagsak("MEL-26", "HENLAGT"),
  lagFagsak("MEL-27", "HENLAGT_BORTFALT"),
];

const mocks = vi.hoisted(() => ({
  hentSammensattNavn: vi.fn(),
}));

vi.mock("../../../../graphql/navn", () => ({
  hentSammensattNavn: mocks.hentSammensattNavn,
}));

vi.mock("../../../../services/modules/anmodningsperioder", () => ({
  send: () => Promise.resolve(),
  hent: () => Promise.resolve(),
}));

vi.mock("../../../../services/modules/fagsaker/fagsak", () => ({
  hentTrygdeavgiftOppsummering: () => Promise.resolve({ harBehandlingMedTrygdeavgift: false }),
}));

vi.mock("../../../../services/modules/kontroll", async () => {
  const actual = await vi.importActual("../../../../services/modules/kontroll");
  return {
    ...actual,
    kontrollerAdresse: () => Promise.resolve({ kontrollfeilList: [] }),
  };
});

vi.mock("../../../../services/modules/fagsaker/sok", () => ({
  send: () => Promise.resolve(fagsakListe),
}));

vi.mock("../../../../services/modules/organisasjoner", () => ({
  hentOrganisasjon: () => Promise.resolve({ orgnr: "999999999", navn: "Ståles Stål AS" }),
}));

vi.mock("../../../../services/modules/lovligekombinasjoner", async () => {
  const actual = await vi.importActual("../../../../services/modules/lovligekombinasjoner");
  return {
    ...actual,
    hentSakstyper: () =>
      Promise.resolve([
        { kode: "EU_EOS", term: EU_EOS },
        { kode: "TRYGDEAVTALE", term: TRYGDEAVTALE },
        { kode: "FTRL", term: FTRL },
      ]),
    hentSakstemaer: () =>
      Promise.resolve([
        { kode: "MEDLEMSKAP_LOVVALG", term: MEDLEMSKAP_LOVVALG },
        { kode: "UNNTAK", term: UNNTAK },
        { kode: "TRYGDEAVGIFT", term: TRYGDEAVGIFT },
      ]),
    hentBehandlingstemaer: () =>
      Promise.resolve([
        { kode: "YRKESAKTIV", term: YRKESAKTIV },
        { kode: "ANMODNING_OM_UNNTAK_HOVEDREGEL", term: ANMODNING_OM_UNNTAK_HOVEDREGEL },
        { kode: "PENSJONIST", term: PENSJONIST },
        { kode: "IKKE_YRKESAKTIV", term: IKKE_YRKESAKTIV },
      ]),
    hentBehandlingstyperForNySak: () =>
      Promise.resolve([
        { kode: "FØRSTEGANG", term: FØRSTEGANG },
        { kode: "HENVENDELSE", term: HENVENDELSE },
        { kode: "KLAGE", term: KLAGE },
      ]),
    hentBehandlingstyperForKnyttTilSak: () =>
      Promise.resolve([
        { kode: "FØRSTEGANG", term: FØRSTEGANG },
        { kode: "NY_VURDERING", term: NY_VURDERING },
        { kode: "HENVENDELSE", term: HENVENDELSE },
        { kode: "KLAGE", term: KLAGE },
      ]),
  };
});

const preloadedState = {
  landkoder: {
    status: "OK",
    data: [
      { kode: "NO", term: "Norge" },
      { kode: "SE", term: "Sverige" },
    ],
  },
  sok: { status: "NOT_STARTED", data: [] },
};

const MELDING_OM_SAKSBEHANDLINGSTID = "Melding om saksbehandlingstid";
const SKAL_TILORDNES = "Legg behandlingen i mine oppgaver";
const FAGSAKVELGER_TITTEL = "Knytt til eksisterende sak eller opprett ny sak";

describe("JournalforingForm", () => {
  let journalpost: Journalpost;
  let journalfør: Mock<(verdier: FieldValues) => Promise<void>>;

  const renderForm = () =>
    renderWithProviders(
      <Journalforingform journalpost={journalpost} journalfør={journalfør} avbrytJournalforing={vi.fn()} />,
      { preloadedState },
    );

  /** Venter til navnet er hentet og fagsakene er lastet inn. */
  const renderOgVentPåFagsaker = async () => {
    const result = renderForm();
    await screen.findByLabelText("Eksisterende sak");
    await waitFor(() => expect(document.getElementById("saksnummer-MEL-23")).toBeInTheDocument());
    return result;
  };

  const opprettNySak = async (sakstema: string, behandlingstype: string) => {
    await userEvent.click(screen.getByLabelText("Opprett ny sak"));
    await userEvent.selectOptions(await screen.findByLabelText("Sakstype"), FTRL);
    await userEvent.selectOptions(screen.getByLabelText("Sakstema"), sakstema);
    await userEvent.selectOptions(screen.getByLabelText("Behandlingstema"), YRKESAKTIV);
    await userEvent.selectOptions(screen.getByLabelText("Behandlingstype"), behandlingstype);
  };

  const knyttTilSak = async (saksnummer: string) => {
    await userEvent.click(document.getElementById(`saksnummer-${saksnummer}`)!);
  };

  beforeEach(() => {
    mocks.hentSammensattNavn.mockReset();
    mocks.hentSammensattNavn.mockResolvedValue(BRUKER_NAVN);
    journalfør = vi.fn<(verdier: FieldValues) => Promise<void>>(() => Promise.resolve());
    journalpost = {
      brukerID: BRUKER_ID,
      virksomhetOrgnr: null,
      avsenderID: BRUKER_ID,
      avsenderNavn: null,
      avsenderType: "PERSON",
      erHovedpartAvsender: true,
      mottattDato: "2023-12-11",
      hoveddokument: { dokumentID: "319584", tittel: "Tittel til Dokument", logiskeVedlegg: [] },
      vedlegg: [],
      behandlingsInformasjon: null,
      mottaksKanalErEessi: false,
      mottaksKanalErElektronisk: false,
    };
  });

  it("viser seksjonene for hovedpart, bruker, avsender og dokumenter", async () => {
    renderForm();

    expect(screen.getByText("Hvem skal dokumentet journalføres på?")).toBeInTheDocument();
    expect(screen.getByText("Informasjon om bruker")).toBeInTheDocument();
    expect(screen.getByText("Informasjon om avsender")).toBeInTheDocument();
    expect(screen.getByText("Dokumenter")).toBeInTheDocument();
    expect(screen.getByLabelText("Brukers f.nr/d-nr.")).toHaveValue(BRUKER_ID);
    await screen.findByLabelText("Eksisterende sak");
  });

  it("viser navnet til bruker og fagsakvelgeren når navnet er funnet", async () => {
    renderForm();

    expect(await screen.findByText(FAGSAKVELGER_TITTEL)).toBeInTheDocument();
    expect(screen.getAllByText(BRUKER_NAVN).length).toBeGreaterThan(0);
  });

  it("viser ikke fagsakvelgeren når navnet til bruker ikke finnes", async () => {
    mocks.hentSammensattNavn.mockResolvedValue(null);
    renderForm();

    await waitFor(() => expect(mocks.hentSammensattNavn).toHaveBeenCalled());
    expect(screen.queryByText(FAGSAKVELGER_TITTEL)).not.toBeInTheDocument();
  });

  it("sending av forvaltningsmelding vises for sakstema MEDLEMSKAP_LOVVALG og behandlingstype FØRSTEGANG", async () => {
    await renderOgVentPåFagsaker();
    await opprettNySak(MEDLEMSKAP_LOVVALG, FØRSTEGANG);

    expect(await screen.findByText(MELDING_OM_SAKSBEHANDLINGSTID)).toBeInTheDocument();
  });

  it("sending av forvaltningsmelding vises IKKE for behandlingstype FØRSTEGANG og sakstema TRYGDEAVGIFT", async () => {
    await renderOgVentPåFagsaker();
    await opprettNySak(TRYGDEAVGIFT, FØRSTEGANG);

    expect(screen.queryByText(MELDING_OM_SAKSBEHANDLINGSTID)).not.toBeInTheDocument();
  });

  it("sending av forvaltningsmelding vises IKKE for behandlingstype FØRSTEGANG og sakstema UNNTAK", async () => {
    await renderOgVentPåFagsaker();
    await opprettNySak(UNNTAK, FØRSTEGANG);

    expect(screen.queryByText(MELDING_OM_SAKSBEHANDLINGSTID)).not.toBeInTheDocument();
  });

  it("sending av forvaltningsmelding vises ikke når man journalfører på virksomhet", async () => {
    await renderOgVentPåFagsaker();

    await userEvent.click(screen.getByLabelText("Virksomhet"));
    await userEvent.type(await screen.findByLabelText("Org.nr."), "999999999");
    expect(await screen.findByText("Ståles Stål AS")).toBeInTheDocument();
    await screen.findByLabelText("Eksisterende sak");
    await waitFor(() => expect(document.getElementById("saksnummer-MEL-23")).toBeInTheDocument());
    await opprettNySak(MEDLEMSKAP_LOVVALG, FØRSTEGANG);

    expect(screen.queryByText(MELDING_OM_SAKSBEHANDLINGSTID)).not.toBeInTheDocument();
  });

  it("skalTilordnes vises når vi oppretter sak", async () => {
    await renderOgVentPåFagsaker();
    await userEvent.click(screen.getByLabelText("Opprett ny sak"));

    expect(screen.getByLabelText(SKAL_TILORDNES)).toBeInTheDocument();
  });

  it("skalTilordnes vises før vi velger sak", async () => {
    await renderOgVentPåFagsaker();

    expect(screen.getByLabelText(SKAL_TILORDNES)).toBeInTheDocument();
  });

  it("skalTilordnes vises ikke når sak har saksstatus HENLAGT", async () => {
    await renderOgVentPåFagsaker();
    await knyttTilSak("MEL-26");

    expect(screen.queryByLabelText(SKAL_TILORDNES)).not.toBeInTheDocument();
  });

  it("skalTilordnes vises ikke når sak har saksstatus HENLAGT_BORTFALT", async () => {
    await renderOgVentPåFagsaker();
    await knyttTilSak("MEL-27");

    expect(screen.queryByLabelText(SKAL_TILORDNES)).not.toBeInTheDocument();
  });

  it("sending av forvaltningsmelding vises når man knytter til sak sakstema MEDLEMSKAP_LOVVALG og behandling NY_VURDERING", async () => {
    await renderOgVentPåFagsaker();
    await knyttTilSak("MEL-23");
    await userEvent.click(await screen.findByLabelText(NY_VURDERING));

    expect(await screen.findByText(MELDING_OM_SAKSBEHANDLINGSTID)).toBeInTheDocument();
  });

  it("sending av forvaltningsmelding vises ikke når man knytter til sak sakstema MEDLEMSKAP_LOVVALG og behandlingstype KLAGE", async () => {
    await renderOgVentPåFagsaker();
    await knyttTilSak("MEL-23");
    await userEvent.click(await screen.findByLabelText(KLAGE));

    expect(screen.queryByText(MELDING_OM_SAKSBEHANDLINGSTID)).not.toBeInTheDocument();
  });

  it("viser feilmeldinger og journalfører ikke når skjemaet sendes inn uten valgt sak", async () => {
    await renderOgVentPåFagsaker();

    await userEvent.click(screen.getByRole("button", { name: "Journalfør" }));

    const feiloppsummering = await waitFor(() => {
      const alert = document.querySelector<HTMLElement>(".feilmelding");
      expect(alert).toBeInTheDocument();
      return alert!;
    });
    expect(
      within(feiloppsummering).getByText(/Velg hvilken sak du ønsker å knytte journalføringen mot/),
    ).toBeInTheDocument();
    expect(journalfør).not.toHaveBeenCalled();
  });

  it("journalfører med verdiene i skjemaet når ny sak er fylt ut", async () => {
    await renderOgVentPåFagsaker();
    await opprettNySak(MEDLEMSKAP_LOVVALG, FØRSTEGANG);
    await screen.findByText(MELDING_OM_SAKSBEHANDLINGSTID);

    await userEvent.click(screen.getByRole("button", { name: "Journalfør" }));

    await waitFor(() => expect(journalfør).toHaveBeenCalled());
    expect(journalfør.mock.calls[0][0]).toMatchObject({
      hovedpart: MKV.Koder.aktoersroller.BRUKER,
      brukerID: BRUKER_ID,
      brukerNavn: BRUKER_NAVN,
      avsenderID: BRUKER_ID,
      avsenderNavn: BRUKER_NAVN,
      saksnummer: "-1",
      sakstype: "FTRL",
      sakstema: "MEDLEMSKAP_LOVVALG",
      behandlingstema: "YRKESAKTIV",
      behandlingstype: "FØRSTEGANG",
      forvaltningsmeldingMottaker: MKV.Koder.forvaltningsmeldingMottaker.BRUKER,
    });
  });
});
