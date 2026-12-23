import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../../melosyskodeverk";
import * as Api from "../../../../../services/api";
import { renderWithProviders } from "../../../../../ducks/test-utils/renderWithProviders";
import { STATUS } from "../../../../../services";
import { kontrollOperations } from "../../../../../ducks/kontroll";

import VurderingBekreftelse from "./vurderingBekreftelse";
import { FRITEKST_INNLEDNING, STANDARD_INNLEDNING } from "./vurderingBekreftelseSchema";

vi.mock("../../../../../services/api", () => ({
  Fagsaker: {
    fagsak: { hent: vi.fn(), lagreBetalingsvalgForPensjonister: vi.fn() },
    aktoer: { hent: vi.fn() },
  },
  Trygdeavgift: {
    hentFakturamottaker: vi.fn(),
    hentTrygdeavgiftMottaker: vi.fn(),
  },
  Behandlinger: {
    resultat: { oppdaterFritekster: vi.fn() },
  },
  Saksflyt: {
    Trygdeavgift: { iverksettPensjonist: vi.fn() },
  },
}));

vi.mock("../../../../../ducks/kontroll", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    kontrollOperations: {
      ...actual.kontrollOperations,
      kontrollerFerdigbehandling: vi.fn(() => () => Promise.resolve()),
    },
  };
});

vi.mock("../../../../../felleskomponenter/dokumentliste", () => ({ default: () => null }));
vi.mock("../../../../../felleskomponenter/htmlEditor", () => ({
  default: ({ name, label, value, onChange, disabled }: any) => (
    <textarea
      aria-label={typeof label === "string" ? label : name}
      data-testid={`html-editor-${name}`}
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

const { NY_VURDERING, FØRSTEGANG } = MKV.Koder.behandlinger.behandlingstyper;
const { FØRSTEGANGSVEDTAK, ENDRINGSVEDTAK } = MKV.Koder.vedtakstyper;

const lagState = (
  behandlingstype: string,
  lagretVedtakstype?: string,
  behandlingsresultatOverrides: Record<string, unknown> = {},
) =>
  ({
    behandlinger: {
      status: STATUS.OK,
      data: {
        behandlingID: 42,
        redigerbart: true,
        oppsummering: {
          behandlingstema: { kode: MKV.Koder.behandlinger.behandlingstema.PENSJONIST },
          behandlingstype: { kode: behandlingstype },
        },
      },
    },
    behandlingsresultat: {
      status: STATUS.OK,
      data: {
        ...(lagretVedtakstype ? { vedtakstype: lagretVedtakstype } : {}),
        ...behandlingsresultatOverrides,
      },
    },
    fagsaker: { status: STATUS.OK, data: { saksnummer: "MEL-1" } },
    mottatteOpplysninger: { status: STATUS.OK, data: {} },
  }) as any;

const fattVedtak = async () => {
  const knapp = screen.getByRole("button", { name: "Bekreft og send orienteringsbrev til bruker" });
  await waitFor(() => expect(knapp).toBeEnabled());
  await userEvent.click(knapp);
};

describe("VurderingBekreftelse (EØS-pensjonist)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(Api.Fagsaker.fagsak.hent).mockResolvedValue({} as any);
    vi.mocked(Api.Fagsaker.aktoer.hent).mockResolvedValue([]);
    vi.mocked(Api.Trygdeavgift.hentFakturamottaker).mockResolvedValue({ navn: "Ola Nordmann" } as any);
    vi.mocked(Api.Trygdeavgift.hentTrygdeavgiftMottaker).mockResolvedValue({} as any);
    vi.mocked(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).mockResolvedValue(undefined as any);
    vi.mocked(Api.Behandlinger.resultat.oppdaterFritekster)
      .mockReset()
      .mockResolvedValue({} as any);
  });

  it("sender ENDRINGSVEDTAK til kontrollen og iverksettingen ved ny vurdering", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(NY_VURDERING),
    });

    await waitFor(
      () =>
        expect(kontrollOperations.kontrollerFerdigbehandling).toHaveBeenCalledWith(
          expect.objectContaining({ behandlingID: 42, vedtakstype: ENDRINGSVEDTAK }),
        ),
      { timeout: 3000 },
    );
    await fattVedtak();

    await waitFor(() =>
      expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ vedtakstype: ENDRINGSVEDTAK }),
      ),
    );
  });

  it("sender FØRSTEGANGSVEDTAK til iverksettingen ved førstegangsbehandling", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await fattVedtak();

    await waitFor(() =>
      expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ vedtakstype: FØRSTEGANGSVEDTAK }),
      ),
    );
  });

  it("sender lagret vedtakstype til iverksettingen også ved ny vurdering", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(NY_VURDERING, FØRSTEGANGSVEDTAK),
    });

    await fattVedtak();

    await waitFor(() =>
      expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ vedtakstype: FØRSTEGANGSVEDTAK }),
      ),
    );
  });

  const velgInnledning = (valg: string) => userEvent.selectOptions(screen.getByLabelText("Innledning"), valg);

  it("viser standard innledning uten editor når ingenting er lagret", () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    expect(screen.getByLabelText("Innledning")).toHaveValue(STANDARD_INNLEDNING);
    expect(screen.queryByTestId("html-editor-innledningFritekst")).not.toBeInTheDocument();
  });

  it("krever tekst når fritekst er valgt", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await velgInnledning(FRITEKST_INNLEDNING);
    const knapp = screen.getByRole("button", { name: "Bekreft og send orienteringsbrev til bruker" });
    await waitFor(() => expect(knapp).toBeDisabled());

    await userEvent.type(screen.getByTestId("html-editor-innledningFritekst"), "<p>Egen innledning</p>");
    await waitFor(() => expect(knapp).toBeEnabled());
  });

  it("autolagrer friteksten", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await velgInnledning(FRITEKST_INNLEDNING);
    await userEvent.type(screen.getByTestId("html-editor-innledningFritekst"), "<p>Egen innledning</p>");

    await waitFor(
      () =>
        expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledWith(42, {
          innledningFritekst: "<p>Egen innledning</p>",
          trygdeavgiftFritekst: "",
        }),
      { timeout: 2000 },
    );
  });

  it("tømmer lagret fritekst når standardtekst velges", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG, undefined, { innledningFritekst: "<p>Lagret innledning</p>" }),
    });

    await velgInnledning(STANDARD_INNLEDNING);

    expect(screen.queryByTestId("html-editor-innledningFritekst")).not.toBeInTheDocument();
    await waitFor(
      () =>
        expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledWith(42, {
          innledningFritekst: "",
          trygdeavgiftFritekst: "",
        }),
      { timeout: 2000 },
    );
  });

  it("lagrer ikke friteksten når saksbehandler ombestemmer seg før autolagringen", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await velgInnledning(FRITEKST_INNLEDNING);
    await userEvent.type(screen.getByTestId("html-editor-innledningFritekst"), "Hei");
    await velgInnledning(STANDARD_INNLEDNING);

    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(Api.Behandlinger.resultat.oppdaterFritekster).not.toHaveBeenCalled();
  });

  it("autolagrer ikke fritekst over maksgrensen", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await velgInnledning(FRITEKST_INNLEDNING);
    fireEvent.change(screen.getByTestId("html-editor-innledningFritekst"), { target: { value: "å".repeat(2001) } });

    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(Api.Behandlinger.resultat.oppdaterFritekster).not.toHaveBeenCalled();
  });

  it("lagrer friteksten før iverksetting", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await velgInnledning(FRITEKST_INNLEDNING);
    await userEvent.type(screen.getByTestId("html-editor-innledningFritekst"), "<p>Egen innledning</p>");
    await fattVedtak();

    await waitFor(() => expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).toHaveBeenCalledTimes(1));
    expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenLastCalledWith(42, {
      innledningFritekst: "<p>Egen innledning</p>",
      trygdeavgiftFritekst: "",
    });
    expect(vi.mocked(Api.Behandlinger.resultat.oppdaterFritekster).mock.invocationCallOrder.at(-1)).toBeLessThan(
      vi.mocked(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).mock.invocationCallOrder[0],
    );
  });

  it("lagrer standardtekst før iverksetting selv om en autolagring av fritekst er underveis", async () => {
    vi.mocked(Api.Behandlinger.resultat.oppdaterFritekster).mockReturnValueOnce(new Promise(() => {}) as any);
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await velgInnledning(FRITEKST_INNLEDNING);
    await userEvent.type(screen.getByTestId("html-editor-innledningFritekst"), "<p>Egen innledning</p>");
    await waitFor(() => expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledTimes(1), {
      timeout: 2000,
    });
    await velgInnledning(STANDARD_INNLEDNING);
    await fattVedtak();

    await waitFor(() => expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).toHaveBeenCalledTimes(1));
    expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenLastCalledWith(42, {
      innledningFritekst: "",
      trygdeavgiftFritekst: "",
    });
  });

  it("iverksetter ikke når lagringen feiler", async () => {
    vi.mocked(Api.Behandlinger.resultat.oppdaterFritekster).mockRejectedValue(new Error("Lagring feilet"));
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    await fattVedtak();

    await waitFor(() => expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalled());
    const knapp = screen.getByRole("button", { name: "Bekreft og send orienteringsbrev til bruker" });
    await waitFor(() => expect(knapp).toBeEnabled());
    expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).not.toHaveBeenCalled();
  });

  it("viser tekst som er lagret som begrunnelse, og lagrer den som fritekst for trygdeavgift", async () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG, undefined, {
        trygdeavgiftFritekst: null,
        begrunnelseFritekst: "<p>Lagret som begrunnelse</p>",
      }),
    });

    expect(screen.getByTestId("html-editor-trygdeavgiftFritekst")).toHaveValue("<p>Lagret som begrunnelse</p>");
    await fattVedtak();

    await waitFor(() => expect(Api.Saksflyt.Trygdeavgift.iverksettPensjonist).toHaveBeenCalledTimes(1));
    expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenLastCalledWith(42, {
      innledningFritekst: "",
      trygdeavgiftFritekst: "<p>Lagret som begrunnelse</p>",
    });
  });

  it("forhåndsvelger fritekst innledning når innledningFritekst er lagret", () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG, undefined, {
        innledningFritekst: "<p>Lagret innledning</p>",
      }),
    });

    expect(screen.getByLabelText("Innledning")).toHaveValue(FRITEKST_INNLEDNING);
    expect(screen.getByTestId("html-editor-innledningFritekst")).toHaveValue("<p>Lagret innledning</p>");
  });
});
