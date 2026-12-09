import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../melosyskodeverk";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { STATUS } from "../../../../services";
import * as Api from "../../../../services/api";

import { VurderingPeriodeArtikkel16 } from "./vurderingPeriodeArtikkel16";

vi.mock("../../../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../../services/api")>();
  return {
    ...actual,
    Lovvalgsperioder: {
      ...actual.Lovvalgsperioder,
      hent: vi.fn(),
      send: vi.fn(),
    },
  };
});

const { FO_883_2004_ART16_1 } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;
const { INNVILGELSE, DELVIS_INNVILGELSE } = MKV.Koder.anmodningsperiodesvartyper;

const LOVVALGSPERIODE_FRA_SVAR = {
  fomDato: "2026-02-01",
  tomDato: "2026-10-31",
  lovvalgsbestemmelse: FO_883_2004_ART16_1,
  lovvalgsland: "NO",
  innvilgelsesResultat: "INNVILGET",
};

const lagState = (anmodningsperiodeSvarType = INNVILGELSE) => ({
  behandlinger: { data: { behandlingID: 1, redigerbart: true }, status: STATUS.OK },
  mottatteOpplysninger: { data: { periode: { fom: "2026-01-01", tom: "2026-12-31" } }, status: STATUS.OK },
  lovvalgsperioder: { data: [], status: STATUS.OK },
  anmodningsperioder: {
    data: [{ fomDato: "2026-01-01", tomDato: "2026-12-31", sendtUtland: true, skalBeregneTrygdeavgift: true }],
    status: STATUS.OK,
  },
  anmodningsperiodesvar: {
    data: {
      anmodningsperiodeSvarType,
      endretPeriode: { fom: "2026-02-01", tom: "2026-10-31" },
      begrunnelseFritekst: null,
    },
    status: STATUS.OK,
  },
});

describe("VurderingPeriodeArtikkel16", () => {
  let props: any;

  beforeEach(() => {
    vi.mocked(Api.Lovvalgsperioder.hent).mockResolvedValue([LOVVALGSPERIODE_FRA_SVAR] as any);
    vi.mocked(Api.Lovvalgsperioder.send).mockImplementation((_, perioder) => Promise.resolve(perioder));
    props = {
      redigerbart: true,
      byggLovvalgsperioder: vi.fn(),
      lovvalgsbestemmelseSomSkalVises: FO_883_2004_ART16_1,
      låsLovvalgsbestemmelse: true,
      oppdaterData: vi.fn(),
      slettData: vi.fn(),
      tilbake: vi.fn(),
      bekreftOgFortsett: vi.fn(),
      aktivtSteg: true,
    };
  });

  it("henter ikke lovvalgsperioden når steget ikke er aktivt", () => {
    props.aktivtSteg = false;
    const { container } = renderWithProviders(<VurderingPeriodeArtikkel16 {...props} />, {
      preloadedState: lagState(),
    });

    expect(container.firstChild).toBeNull();
    expect(Api.Lovvalgsperioder.hent).not.toHaveBeenCalled();
  });

  it("henter lovvalgsperioden fra svaret og viser perioden fra delvis innvilgelse", async () => {
    renderWithProviders(<VurderingPeriodeArtikkel16 {...props} />, { preloadedState: lagState(DELVIS_INNVILGELSE) });

    expect(await screen.findByText("01.02.2026 - 31.10.2026")).toBeInTheDocument();
    expect(Api.Lovvalgsperioder.hent).toHaveBeenCalledWith(1);
  });

  it("lagrer lovvalgsperioden med valgt periode før neste steg", async () => {
    renderWithProviders(<VurderingPeriodeArtikkel16 {...props} />, { preloadedState: lagState(DELVIS_INNVILGELSE) });

    await userEvent.click(await screen.findByRole("button", { name: "Bekreft og fortsett" }));

    await waitFor(() => expect(props.bekreftOgFortsett).toHaveBeenCalled());
    expect(Api.Lovvalgsperioder.send).toHaveBeenCalledWith(1, [
      { ...LOVVALGSPERIODE_FRA_SVAR, fomDato: "2026-02-01", tomDato: "2026-10-31" },
    ]);
  });
});
