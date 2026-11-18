import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import VurderingBestemmelse from "./vurderingBestemmelse";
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

const lagProps = ({
  resultat = {},
  stegStatus = "FERDIG",
  redigerbart = true,
  aktivtSteg = false,
}: { resultat?: Record<string, unknown>; stegStatus?: string; redigerbart?: boolean; aktivtSteg?: boolean } = {}) => ({
  data: {
    vedtakValg: [{ kode: "JA_FATTE_VEDTAK", term: "Ja, fatte vedtak" }],
    bestemmelseValg: [{ kode: "UK_ART6_1", term: "Artikkel 6.1" }],
  },
  resultat: {
    vedtak: "JA_FATTE_VEDTAK",
    bestemmelse: "UK_ART6_1",
    lovvalgsperiodeFom: "2026-01-01",
    lovvalgsperiodeTom: "2026-12-31",
    ...resultat,
  },
  steg: { navn: "BESTEMMELSE", status: stegStatus, nummer: 2 },
  fortsett: vi.fn(),
  tilbake: vi.fn(),
  oppdaterFlyt: vi.fn(),
  redigerbart,
  // Som standard ikke aktivt, så steget ikke sender svaret sitt når det vises.
  aktivtSteg,
});

const renderBestemmelse = (props: ReturnType<typeof lagProps>, oppsummering = {}) =>
  renderWithProviders(<VurderingBestemmelse {...(props as any)} />, {
    preloadedState: { behandlinger: { data: { behandlingID: 123, oppsummering } } },
  });

const bekreftKnapp = () => screen.getByRole("button", { name: "Bekreft og fortsett" });

describe("VurderingBestemmelse for Avtaleland: perioden", () => {
  beforeEach(() => {
    toggle.forskuddsfakturering = true;
  });

  it("viser ikke perioden når togglen er av", () => {
    toggle.forskuddsfakturering = false;
    renderBestemmelse(lagProps());

    expect(screen.queryByRole("button", { name: "Endre" })).not.toBeInTheDocument();
  });

  it("viser ikke perioden for en behandling avsluttet før prodsetting", () => {
    renderBestemmelse(lagProps({ redigerbart: false }), AVSLUTTET_FØR_PRODUKSJON);

    expect(screen.queryByRole("button", { name: "Endre" })).not.toBeInTheDocument();
  });

  it("viser ikke perioden når saksbehandleren ikke skal fatte vedtak", async () => {
    renderBestemmelse(lagProps({ resultat: { vedtak: "NEI_AVSLAG", lovvalgsperiodeFom: "2027-01-01" } }));

    expect(screen.queryByRole("button", { name: "Endre" })).not.toBeInTheDocument();
  });

  it("låser perioden mens et svar fra steget er på vei", async () => {
    renderBestemmelse(lagProps({ aktivtSteg: true }));

    expect(screen.getByRole("button", { name: "Endre" })).toBeDisabled();
  });

  it("viser perioden når togglen er på", () => {
    renderBestemmelse(lagProps());

    expect(screen.getByText("Lovvalgsperiode")).toBeInTheDocument();
    expect(screen.getByText("01.01.2026 -", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("31.12.2026")).toBeInTheDocument();
  });

  it("lagrer ny tom i flyten", async () => {
    const props = lagProps();
    renderBestemmelse(props);

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Endre" })));
    const tomFelt = screen.getAllByRole("textbox").find((felt) => felt.tagName === "INPUT")!;
    await act(async () => fireEvent.change(tomFelt, { target: { value: "30.06.2026" } }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Lagre" })));

    expect(props.oppdaterFlyt).toHaveBeenCalledWith(
      expect.objectContaining({ lovvalgsperiodeTom: "2026-06-30" }),
      expect.any(Function),
    );
  });

  describe("«Bekreft og fortsett»", () => {
    it("er på når steget er ferdig og perioden er gyldig", async () => {
      renderBestemmelse(lagProps());

      await waitFor(() => expect(bekreftKnapp()).toBeEnabled());
    });

    it("er av når fom er etter tom", async () => {
      renderBestemmelse(lagProps({ resultat: { lovvalgsperiodeFom: "2027-01-01" } }));

      await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(bekreftKnapp()).toBeDisabled();
    });

    it("sjekker ikke perioden når togglen er av", async () => {
      toggle.forskuddsfakturering = false;
      renderBestemmelse(lagProps({ resultat: { lovvalgsperiodeFom: "2027-01-01" } }));

      await waitFor(() => expect(bekreftKnapp()).toBeEnabled());
    });
  });
});
