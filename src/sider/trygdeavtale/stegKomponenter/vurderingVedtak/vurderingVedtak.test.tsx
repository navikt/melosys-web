import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import VurderingVedtak from "./vurderingVedtak";
import { FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND } from "../../../../utils/dato";

const toggle = vi.hoisted(() => ({ forskuddsfakturering: false }));
vi.mock("../../../../featuretoggle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../featuretoggle")>()),
  useFeatureToggle: (navn: string) =>
    navn === "melosys.avtaleland.forskuddsfakturering" ? toggle.forskuddsfakturering : false,
}));

const AVSLUTTET_FØR_PRODUKSJON = {
  behandlingsstatus: { kode: "AVSLUTTET" },
  endretDato: FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND.clone().subtract(1, "days").toISOString(),
};

declare const mswServer: ReturnType<typeof import("msw/node").setupServer>;

const BEHANDLING_ID = 123;

const lagProps = ({
  resultat = {},
  redigerbart = true,
  stegStatus = "IKKE_FERDIG",
}: {
  resultat?: Record<string, unknown>;
  redigerbart?: boolean;
  stegStatus?: string;
} = {}) => ({
  data: { bestemmelseValg: [] },
  resultat: {
    lovvalgsperiodeFom: "2026-01-01",
    lovvalgsperiodeTom: "2026-12-31",
    bestemmelse: "UK_ART6_1",
    ...resultat,
  },
  steg: { navn: "VEDTAK", status: stegStatus, nummer: 5 },
  oppdaterFlyt: vi.fn(),
  tilbake: vi.fn(),
  lagreOgFatteVedtak: vi.fn(),
  redigerbart,
  // Ikke aktivt, så steget ikke kontrollerer behandlingen eller lagrer friteksten.
  aktivtSteg: false,
});

const renderVedtak = (props: ReturnType<typeof lagProps>, oppsummering = {}) =>
  renderWithProviders(<VurderingVedtak {...(props as any)} />, {
    preloadedState: { behandlinger: { data: { behandlingID: BEHANDLING_ID, oppsummering } } },
  });

// Fritekstfeltene er også tekstbokser, men bare datofeltet er et input-element.
const tomFelt = () => screen.getAllByRole("textbox").find((felt) => felt.tagName === "INPUT")!;

const endreTom = async (tom: string) => {
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Endre" })));
  await act(async () => fireEvent.change(tomFelt(), { target: { value: tom } }));
};

describe("VurderingVedtak for Avtaleland: perioden", () => {
  const hentedeLovvalgsperioder: string[] = [];

  beforeEach(() => {
    toggle.forskuddsfakturering = false;
    hentedeLovvalgsperioder.length = 0;
    mswServer.use(
      http.get("/api/lovvalgsperioder/:behandlingID", ({ params }) => {
        hentedeLovvalgsperioder.push(String(params.behandlingID));
        return HttpResponse.json([]);
      }),
      http.post("/api/dokumenter/v2/mulige-mottakere/:behandlingID", () =>
        HttpResponse.json({ hovedMottaker: null, kopiMottakere: [], fasteMottakere: [] }),
      ),
      http.get("/api/dokumenter/v2/standardvedlegg/:dokument", () => HttpResponse.json([])),
    );
  });

  it("viser perioden fra flyten", () => {
    renderVedtak(lagProps());

    expect(screen.getByText("Periode")).toBeInTheDocument();
    expect(screen.getByText("01.01.2026 -", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("31.12.2026")).toBeInTheDocument();
  });

  it("lagrer ny tom i flyten og leser lovvalgsperioden på nytt etterpå", async () => {
    const props = lagProps();
    renderVedtak(props);

    await endreTom("30.06.2026");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Lagre" })));

    expect(props.oppdaterFlyt).toHaveBeenCalledWith(
      expect.objectContaining({ lovvalgsperiodeFom: "2026-01-01", lovvalgsperiodeTom: "2026-06-30" }),
      expect.any(Function),
    );
    await act(async () => props.oppdaterFlyt.mock.calls[0][1]());
    await waitFor(() => expect(hentedeLovvalgsperioder).toEqual([String(BEHANDLING_ID)]));
  });

  it("slår av «Lagre» når tom er før fom", async () => {
    renderVedtak(lagProps());

    await endreTom("31.12.2025");

    await waitFor(() => expect(screen.getByRole("button", { name: "Lagre" })).toBeDisabled());
  });

  it("slår av «Endre» når behandlingen ikke er redigerbar", () => {
    renderVedtak(lagProps({ redigerbart: false }));

    expect(screen.getByRole("button", { name: "Endre" })).toBeDisabled();
  });

  describe("«Fatt vedtak»", () => {
    it("er på når steget er ferdig og perioden er gyldig", async () => {
      renderVedtak(lagProps({ stegStatus: "FERDIG" }));

      await waitFor(() => expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeEnabled());
    });

    it("er av når fom er etter tom", async () => {
      renderVedtak(lagProps({ stegStatus: "FERDIG", resultat: { lovvalgsperiodeFom: "2027-01-01" } }));

      await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeDisabled();
    });

    it("er av når en ugyldig tom står i datofeltet", async () => {
      renderVedtak(lagProps({ stegStatus: "FERDIG" }));
      await waitFor(() => expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeEnabled());

      await endreTom("31.12.2025");

      await waitFor(() => expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeDisabled());
    });
  });

  describe("med forskuddsfakturering på", () => {
    beforeEach(() => {
      toggle.forskuddsfakturering = true;
    });

    it("viser ikke perioden, fordi den vises i bestemmelsessteget", () => {
      renderVedtak(lagProps());

      expect(screen.queryByText("Periode")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Endre" })).not.toBeInTheDocument();
    });

    it("holder «Fatt vedtak» av når fom er etter tom", async () => {
      renderVedtak(lagProps({ stegStatus: "FERDIG", resultat: { lovvalgsperiodeFom: "2027-01-01" } }));

      await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeDisabled();
    });

    it("viser perioden for en behandling avsluttet før prodsetting", () => {
      renderVedtak(lagProps({ redigerbart: false }), AVSLUTTET_FØR_PRODUKSJON);

      expect(screen.getByText("Periode")).toBeInTheDocument();
    });
  });
});
