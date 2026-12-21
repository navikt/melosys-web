import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../../melosyskodeverk";
import * as Api from "../../../../../services/api";
import { renderWithProviders } from "../../../../../ducks/test-utils/renderWithProviders";
import { STATUS } from "../../../../../services";
import { kontrollOperations } from "../../../../../ducks/kontroll";

import VurderingBekreftelse from "./vurderingBekreftelse";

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

  it("viser standard innledning som default, lar bruker velge fritekst innledning og viser omdøpt begrunnelsesfelt", async () => {
    vi.mocked(Api.Behandlinger.resultat.oppdaterFritekster).mockResolvedValue({} as any);

    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG),
    });

    expect(screen.getByLabelText("Fritekst for trygdeavgift")).toBeInTheDocument();
    expect(screen.queryByTestId("html-editor-innledningFritekst")).not.toBeInTheDocument();

    const innledningSelect = screen.getByLabelText("Innledning");
    await userEvent.selectOptions(innledningSelect, "FRITEKST_INNLEDNING");

    const innledningEditor = screen.getByTestId("html-editor-innledningFritekst");
    expect(innledningEditor).toBeInTheDocument();

    const knapp = screen.getByRole("button", { name: "Bekreft og send orienteringsbrev til bruker" });
    await waitFor(() => expect(knapp).toBeDisabled());

    await userEvent.type(innledningEditor, "<p>Egen innledning</p>");
    await waitFor(() => expect(knapp).toBeEnabled());

    await waitFor(
      () =>
        expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledWith(42, {
          innledningFritekst: "<p>Egen innledning</p>",
          begrunnelseFritekst: "",
        }),
      { timeout: 2000 },
    );

    vi.mocked(Api.Behandlinger.resultat.oppdaterFritekster).mockClear();
    await userEvent.selectOptions(innledningSelect, "STANDARD_INNLEDNING");

    expect(screen.queryByTestId("html-editor-innledningFritekst")).not.toBeInTheDocument();
    await waitFor(
      () =>
        expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledWith(42, {
          innledningFritekst: "",
          begrunnelseFritekst: "",
        }),
      { timeout: 2000 },
    );
  });

  it("forhåndsvelger fritekst innledning når innledningFritekst er lagret", () => {
    renderWithProviders(<VurderingBekreftelse tilbake={vi.fn()} aktivtSteg />, {
      preloadedState: lagState(FØRSTEGANG, undefined, {
        innledningFritekst: "<p>Lagret innledning</p>",
      }),
    });

    expect(screen.getByLabelText("Innledning")).toHaveValue("FRITEKST_INNLEDNING");
    expect(screen.getByTestId("html-editor-innledningFritekst")).toHaveValue("<p>Lagret innledning</p>");
  });
});
