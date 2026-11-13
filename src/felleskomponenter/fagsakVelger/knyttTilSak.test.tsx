import { ComponentProps } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn } from "react-hook-form";

import MKV from "../../melosyskodeverk";
import KnyttTilSak from "./knyttTilSak";
import { renderWithProviders } from "../../ducks/test-utils/renderWithProviders";

const mocks = vi.hoisted(() => {
  return {
    hent: vi.fn(),
    hentBehandlingstyperForKnyttTilSak: vi.fn(() => Promise.resolve([{ kode: "AARSAVREGNING", term: "Årsavregning" }])),
    hentTrygdeavgiftOppsummering: vi.fn(() => Promise.resolve({ harBehandlingMedTrygdeavgift: false })),
  };
});
vi.mock("../../services/modules/anmodningsperioder", () => ({
  hent: () => Promise.resolve(mocks.hent()),
}));
vi.mock("../../services/modules/lovligekombinasjoner", () => ({
  hentBehandlingstemaer: () =>
    Promise.resolve([
      { kode: "YRKESAKTIV", term: "Yrkesaktiv" },
      { kode: "PENSJONIST", term: "Pensjonist" },
    ]),
  hentBehandlingstyperForKnyttTilSak: () => mocks.hentBehandlingstyperForKnyttTilSak(),
}));
vi.mock("../../services/modules/fagsaker/fagsak", () => ({
  hentTrygdeavgiftOppsummering: () => mocks.hentTrygdeavgiftOppsummering(),
}));

type Sak = ComponentProps<typeof KnyttTilSak>["sak"];
type Behandling = Sak["behandlingOversikter"][number];

const { AVSLUTTET, UNDER_BEHANDLING } = MKV.Koder.behandlinger.behandlingsstatus;
const { ÅRSAVREGNING, NY_VURDERING, FØRSTEGANG } = MKV.Koder.behandlinger.behandlingstyper;
const { YRKESAKTIV, PENSJONIST } = MKV.Koder.behandlinger.behandlingstema;

const lagBehandling = (behandlingID: number, statuskode: string = AVSLUTTET): Behandling => ({
  behandlingsstatus: { kode: statuskode, term: statuskode },
  behandlingstype: { kode: FØRSTEGANG, term: "Førstegangsbehandling" },
  behandlingstema: { kode: YRKESAKTIV, term: "Yrkesaktiv" },
  behandlingID,
  opprettetDato: "2024-01-01",
  behandlingsresultattype: { kode: "", term: "" },
  svarFrist: "",
});

let form: UseFormReturn<FieldValues>;

interface TestWrapperProps {
  sak: Sak;
  erJournalføring?: boolean;
  defaultValues?: FieldValues;
}

function TestWrapper({ sak, erJournalføring, defaultValues }: TestWrapperProps) {
  const methods = useForm({ defaultValues });
  form = methods;
  return (
    <FormProvider {...methods}>
      <KnyttTilSak sak={sak} erJournalføring={erJournalføring} />
    </FormProvider>
  );
}

const ventPåLasting = () => waitFor(() => expect(screen.queryByTitle("Laster saksdata...")).not.toBeInTheDocument());

describe("KnyttTilSak", () => {
  let props: TestWrapperProps & { sak: Sak; defaultValues: FieldValues };

  const renderKnyttTilSak = async () => {
    const result = renderWithProviders(<TestWrapper {...props} />);
    await ventPåLasting();
    return result;
  };

  beforeEach(() => {
    props = {
      sak: {
        sakstype: {
          kode: MKV.Koder.sakstyper.EU_EOS,
          term: "EØS",
        },
        sakstema: {
          kode: MKV.Koder.sakstemaer.MEDLEMSKAP_LOVVALG,
          term: "Medlemskap og lovvalg",
        },
        saksstatus: {
          kode: MKV.Koder.saksstatuser.UNDER_BEHANDLING,
          term: "Under behandling",
        },
        saksnummer: "123",
        behandlingOversikter: [lagBehandling(1)],
      } as Sak,
      defaultValues: {
        opprettBehandling: null,
        behandlingstema: null,
        behandlingstype: null,
        hovedpart: MKV.Koder.aktoersroller.BRUKER,
      },
      erJournalføring: true,
    };
    mocks.hent.mockReset();
    mocks.hentTrygdeavgiftOppsummering.mockReset();
    mocks.hentTrygdeavgiftOppsummering.mockReturnValue(Promise.resolve({ harBehandlingMedTrygdeavgift: false }));
  });

  it(`Vis komponent for knytte til eksisterende sak komponent og knapper for å opprette ny behandling dersom siste behandling er inaktiv`, async () => {
    await renderKnyttTilSak();

    expect(screen.getByText("Tidligere behandling er avsluttet.")).toBeInTheDocument();
    expect(screen.getByText("Velg hva du vil gjøre med dokumentet")).toBeInTheDocument();
    const radiogruppe = screen.getAllByRole("radiogroup")[0];
    expect(within(radiogruppe).queryAllByRole("radio")).toHaveLength(2);
    expect(within(radiogruppe).getByLabelText("Opprett ny behandling")).toBeInTheDocument();
  });

  it(`Ikke vis knytt til eksisterende sak komponent dersom siste behandling er aktiv`, async () => {
    props.sak.behandlingOversikter[0] = lagBehandling(1, UNDER_BEHANDLING);

    await renderKnyttTilSak();

    expect(screen.queryByText("Velg hva du vil gjøre med dokumentet")).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it(`Ikke vis knytt til eksisterende sak komponent dersom status er henlagt`, async () => {
    props.sak.saksstatus.kode = MKV.Koder.saksstatuser.HENLAGT;
    props.erJournalføring = false;

    await renderKnyttTilSak();

    expect(screen.queryByText("Velg hva du vil gjøre med dokumentet")).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByText(/Du kan ikke opprette en ny behandling/i)).toBeInTheDocument();
  });

  it(`Vis vurder dokument dersom man er i journalføring-kontekst`, async () => {
    props.sak.behandlingOversikter[0] = lagBehandling(1, UNDER_BEHANDLING);
    props.erJournalføring = true;

    await renderKnyttTilSak();

    expect(screen.getByRole("checkbox")).toBeInTheDocument();
    expect(screen.getByText(`Oppdater behandlingsstatus til "Vurder dokument"`)).toBeInTheDocument();
    expect(form.getValues("vurderDokument")).toBe(true);
  });

  it(`Ikke vis vurder dokument dersom man er i opprett ny sak/behandling-kontekst`, async () => {
    props.sak.behandlingOversikter[0] = lagBehandling(1, UNDER_BEHANDLING);
    props.erJournalføring = false;

    await renderKnyttTilSak();

    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText(`Oppdater behandlingsstatus til "Vurder dokument"`)).toBeNull();
    expect(screen.getByText(/Du kan ikke opprette en ny behandling/i)).toBeInTheDocument();
  });

  it(`Vis varselmelding om anmodning om unntak dersom siste behandling er pågående artikkel 16 sak`, async () => {
    mocks.hent.mockReturnValueOnce({ anmodningsperioder: [{ sendtUtland: true }] });
    props.sak.behandlingOversikter[0] = lagBehandling(1, UNDER_BEHANDLING);

    await renderKnyttTilSak();

    expect(mocks.hent).toHaveBeenCalledOnce();
    expect(screen.getByText(/Hvis du har mottatt svar på anmodning om unntak skal du/i)).toBeInTheDocument();
  });

  it(`Ikke vis varselmelding om anmodning om unntak dersom siste behandling er avsluttet artikkel 16 sak`, async () => {
    mocks.hent.mockReturnValueOnce({ anmodningsperioder: [{ sendtUtland: true }] });

    await renderKnyttTilSak();

    expect(mocks.hent).toHaveBeenCalledOnce();
    expect(screen.queryByText(/Hvis du har mottatt svar på anmodning om unntak skal du/i)).toBeNull();
    expect(screen.getByText("Tidligere behandling er avsluttet.")).toBeInTheDocument();
  });

  it("viser behandlingstypevalg når behandlingstema er valgt", async () => {
    props.defaultValues.behandlingstema = YRKESAKTIV;
    props.defaultValues.opprettBehandling = true;

    await renderKnyttTilSak();

    expect(mocks.hentBehandlingstyperForKnyttTilSak).toHaveBeenCalled();
    const behandlingstypeGroup = screen.getByRole("radiogroup", { name: "Behandlingstype" });
    expect(within(behandlingstypeGroup).getAllByRole("radio")).toHaveLength(1);
    expect(within(behandlingstypeGroup).getByLabelText("Årsavregning")).toBeInTheDocument();
  });

  it("håndterer feil ved henting av behandlingstyper", async () => {
    // Suppress console.error for denne spesifikke testen, siden det er feilhåndtering som testes
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mocks.hentBehandlingstyperForKnyttTilSak.mockRejectedValueOnce(new Error("API Error"));
    props.defaultValues.behandlingstema = YRKESAKTIV;
    props.defaultValues.opprettBehandling = true;

    await renderKnyttTilSak();

    expect(mocks.hentBehandlingstyperForKnyttTilSak).toHaveBeenCalled();
    const behandlingstypeGroup = screen.getByRole("radiogroup", { name: "Behandlingstype" });
    expect(within(behandlingstypeGroup).queryAllByRole("radio")).toHaveLength(0);

    consoleSpy.mockRestore();
  });

  describe("State-håndtering ved saksbytting", () => {
    it("nullstiller behandlingstyper når man bytter til ny sak", async () => {
      props.defaultValues.behandlingstema = YRKESAKTIV;
      props.defaultValues.opprettBehandling = true;

      const { rerender } = await renderKnyttTilSak();
      expect(screen.getByText("Årsavregning")).toBeInTheDocument();

      // Ny sak gir ingen mulige behandlingstyper
      mocks.hentBehandlingstyperForKnyttTilSak.mockResolvedValueOnce([]);
      rerender(
        <TestWrapper {...props} sak={{ ...props.sak, saksnummer: "456", behandlingOversikter: [lagBehandling(2)] }} />,
      );
      await ventPåLasting();

      expect(screen.queryByText("Årsavregning")).toBeNull();
      const behandlingstypeGroup = screen.getByRole("radiogroup", { name: "Behandlingstype" });
      expect(within(behandlingstypeGroup).queryAllByRole("radio")).toHaveLength(0);
    });

    it("setter behandlingstema når man bytter til ny sak med avsluttet behandling", async () => {
      props.defaultValues.behandlingstema = null;

      await renderKnyttTilSak();

      expect(screen.getByText("Tidligere behandling er avsluttet.")).toBeInTheDocument();
      expect(form.getValues("behandlingstema")).toBe(YRKESAKTIV);
      expect(form.getValues("opprettBehandling")).toBe(true);
    });

    it("rendrer korrekt UI etter saksbytting fra aktiv til avsluttet behandling", async () => {
      props.sak.behandlingOversikter[0] = lagBehandling(1, UNDER_BEHANDLING);

      const { rerender } = await renderKnyttTilSak();

      // Skal vise vurder dokument checkbox for aktiv behandling
      expect(screen.getByRole("checkbox")).toBeInTheDocument();

      rerender(
        <TestWrapper {...props} sak={{ ...props.sak, saksnummer: "789", behandlingOversikter: [lagBehandling(3)] }} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Tidligere behandling er avsluttet.")).toBeInTheDocument();
        expect(screen.getByText("Velg hva du vil gjøre med dokumentet")).toBeInTheDocument();
      });
    });

    it("bytter korrekt mellom panelvisning, feilmelding og tilbake til panelvisning", async () => {
      props.erJournalføring = false;

      // 1. Start med avsluttet behandling - skal vise panelet
      const { rerender } = await renderKnyttTilSak();
      expect(screen.getByText("Tidligere behandling er avsluttet.")).toBeInTheDocument();

      // 2. Bytt til henlagt sak - skal vise feilmelding
      const henlagtSak: Sak = {
        ...props.sak,
        saksnummer: "MEL-456",
        saksstatus: { kode: MKV.Koder.saksstatuser.HENLAGT, term: "Henlagt" },
      };
      rerender(<TestWrapper {...props} sak={henlagtSak} />);

      await waitFor(() => {
        expect(screen.queryByText("Tidligere behandling er avsluttet.")).toBeNull();
        expect(screen.getByText(/Du kan ikke opprette en ny behandling/i)).toBeInTheDocument();
      });

      // 3. Bytt tilbake til første sak - skal vise panelet igjen
      rerender(<TestWrapper {...props} sak={{ ...props.sak, behandlingOversikter: [lagBehandling(1)] }} />);

      await waitFor(() => {
        expect(screen.queryByText(/Du kan ikke opprette en ny behandling/i)).toBeNull();
        expect(screen.getByText("Tidligere behandling er avsluttet.")).toBeInTheDocument();
      });
    });

    it("fjerner behandlingstype når man velger å ikke opprette behandling", async () => {
      const user = userEvent.setup();
      await renderKnyttTilSak();

      await user.click(screen.getByLabelText("Årsavregning"));
      expect(form.getValues("behandlingstype")).toBe("AARSAVREGNING");

      await user.click(screen.getByLabelText("Uten å opprette behandling"));

      await waitFor(() => expect(form.getValues("behandlingstype")).toBeUndefined());
      expect(form.getValues("opprettBehandling")).toBe(false);
      expect(screen.queryByRole("radiogroup", { name: "Behandlingstype" })).toBeNull();
    });
  });

  describe("Behandlingstema readOnly ved årsavregning", () => {
    beforeEach(() => {
      mocks.hentBehandlingstyperForKnyttTilSak.mockResolvedValueOnce([
        { kode: NY_VURDERING, term: "Ny vurdering" },
        { kode: ÅRSAVREGNING, term: "Årsavregning" },
      ]);
    });

    it("behandlingstema-dropdown er readOnly når behandlingstype er årsavregning og saken har eksisterende behandlinger", async () => {
      props.defaultValues.opprettBehandling = true;
      props.defaultValues.behandlingstema = YRKESAKTIV;
      props.defaultValues.behandlingstype = ÅRSAVREGNING;

      await renderKnyttTilSak();

      // Låseikonet legger "Skrivebeskyttet" i label-teksten, derfor regex
      const behandlingstemaSelect = screen.getByLabelText(/Behandlingstema/);
      expect(behandlingstemaSelect).not.toBeDisabled();
      expect(behandlingstemaSelect.closest(".aksel-form-field")).toHaveClass("aksel-form-field--readonly");
    });

    it("behandlingstema-dropdown er IKKE readOnly når behandlingstype ikke er årsavregning", async () => {
      props.defaultValues.opprettBehandling = true;
      props.defaultValues.behandlingstema = YRKESAKTIV;
      props.defaultValues.behandlingstype = NY_VURDERING;

      await renderKnyttTilSak();

      const behandlingstemaSelect = screen.getByLabelText("Behandlingstema");
      expect(behandlingstemaSelect).not.toBeDisabled();
      expect(behandlingstemaSelect.closest(".aksel-form-field")).not.toHaveClass("aksel-form-field--readonly");
    });

    it("viser riktig hjelpetekst når behandlingstema er disabled pga årsavregning", async () => {
      props.defaultValues.opprettBehandling = true;
      props.defaultValues.behandlingstema = YRKESAKTIV;
      props.defaultValues.behandlingstype = ÅRSAVREGNING;

      await renderKnyttTilSak();

      expect(
        screen.getByText(/Du kan ikke endre behandlingstema når saken har en tilknyttet fakturaserie eller/),
      ).toBeInTheDocument();
    });

    it("viser hjelpetekst når saken har trygdeavgift", async () => {
      mocks.hentTrygdeavgiftOppsummering.mockReturnValueOnce(Promise.resolve({ harBehandlingMedTrygdeavgift: true }));
      props.defaultValues.opprettBehandling = true;
      props.defaultValues.behandlingstema = YRKESAKTIV;

      await renderKnyttTilSak();

      // Låseikonet legger "Skrivebeskyttet" i label-teksten, derfor regex
      const behandlingstemaSelect = screen.getByLabelText(/Behandlingstema/);
      expect(behandlingstemaSelect).not.toBeDisabled();
      expect(behandlingstemaSelect.closest(".aksel-form-field")).toHaveClass("aksel-form-field--readonly");
      expect(
        screen.getByText(/Du kan ikke endre behandlingstema når saken har en tilknyttet fakturaserie eller/),
      ).toBeInTheDocument();
    });

    it("arver behandlingstema automatisk fra første behandling når årsavregning velges", async () => {
      const user = userEvent.setup();
      props.defaultValues.behandlingstype = NY_VURDERING;
      // behandlingOversikter er sortert nyest først; første (eldste) behandling har YRKESAKTIV
      props.sak.behandlingOversikter = [
        { ...lagBehandling(2), behandlingstema: { kode: PENSJONIST, term: "Pensjonist" } },
        lagBehandling(1),
      ];

      await renderKnyttTilSak();

      // Bruker velger et annet tema først
      await user.selectOptions(screen.getByLabelText("Behandlingstema"), PENSJONIST);
      await user.click(screen.getByLabelText("Ny vurdering"));
      expect(form.getValues("behandlingstema")).toBe(PENSJONIST);

      // Bruker bytter behandlingstype til årsavregning
      await user.click(screen.getByLabelText("Årsavregning"));

      await waitFor(() => expect(form.getValues("behandlingstema")).toBe(YRKESAKTIV));
    });
  });
});
