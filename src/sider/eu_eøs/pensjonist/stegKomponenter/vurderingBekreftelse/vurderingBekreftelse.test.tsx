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

const { NY_VURDERING, FØRSTEGANG } = MKV.Koder.behandlinger.behandlingstyper;
const { FØRSTEGANGSVEDTAK, ENDRINGSVEDTAK } = MKV.Koder.vedtakstyper;

const lagState = (behandlingstype: string, lagretVedtakstype?: string) =>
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
    behandlingsresultat: { status: STATUS.OK, data: lagretVedtakstype ? { vedtakstype: lagretVedtakstype } : {} },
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
});
