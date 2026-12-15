import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, fireEvent } from "@testing-library/react";

import MKV from "../../../../melosyskodeverk";
import { VurderingArtikkel16Anmodning } from "./vurderingArtikkel16Anmodning";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";

vi.mock("../../../../ducks/avklartefakta", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    avklartefaktaSelectors: {
      ...actual.avklartefaktaSelectors,
      ArbeidslandKTSelector: () => [{ kode: "SE", term: "Sverige" }],
    },
  };
});

vi.mock("../../../../ducks/dokumenter", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    dokumenterSelectors: {
      ...actual.dokumenterSelectors,
      AlleFysiskeDokumentSelector: () => [],
    },
  };
});

vi.mock("../../../../ducks/mottatteOpplysninger", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    mottatteOpplysningerSelectors: {
      ...actual.mottatteOpplysningerSelectors,
      MottatteOpplysningerStatusSelector: () => "OK",
    },
  };
});

vi.mock("../../../../ducks/kontroll", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    kontrollSelectors: {
      ...actual.kontrollSelectors,
      KontrollFeilSelector: () => [],
    },
    kontrollOperations: {
      ...actual.kontrollOperations,
      kontrollerAnmodningOmUnntak: vi.fn(() => () => Promise.resolve()),
      resetKontrollFeil: vi.fn(() => ({ type: "KONTROLL_RESET" })),
    },
  };
});

describe("VurderingArtikkel16Anmodning - TWFA checkbox", () => {
  let props: any;

  beforeEach(() => {
    vi.clearAllMocks();
    props = {
      tilstand: {
        unntaksvilkår: {
          begrunnelseKoder: [],
          begrunnelseFritekst: "",
          begrunnelseFritekstEngelsk: "",
        },
        muligeBegrunnelseValg: [],
        erIDirekteTilArtikkel16Flyt: false,
        harAvklaring: false,
      },
      bekreftOgFortsett: vi.fn(),
      tilbake: vi.fn(),
      oppdaterData: vi.fn(),
      slettData: vi.fn(),
      redigerbart: true,
      aktivtSteg: true,
      lagreVilkarHandler: vi.fn(),
      lagreAnmodningsperioderHandler: vi.fn().mockResolvedValue(undefined),
      byggAnmodningsperioderHandler: vi.fn().mockResolvedValue(undefined),
      lagreOgBestillAnmodningsperioder: vi.fn().mockResolvedValue(undefined),
    };
  });

  it("viser ikke TWFA-checkbox når ingen artikkel er valgt", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />);
    expect(screen.queryByText(/Rammeavtale om fjernarbeid/)).not.toBeInTheDocument();
  });

  it("viser deaktivert TWFA-checkbox når redigerbart er false og artikkel 13(1)(a) er valgt", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} redigerbart={false} />, {
      preloadedState: {
        anmodningsperioder: {
          status: "OK",
          data: [
            {
              unntakFraBestemmelse: MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1A,
              fomDato: "2024-01-01",
              tomDato: "2024-12-31",
            },
          ],
        },
      } as any,
    });
    const checkbox = screen.getByRole("checkbox", { name: /Rammeavtale om fjernarbeid/i });
    expect(checkbox).toBeDisabled();
  });

  it("viser TWFA-checkbox når artikkel 13(1)(a) er valgt", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />, {
      preloadedState: {
        anmodningsperioder: {
          status: "OK",
          data: [
            {
              unntakFraBestemmelse: MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1A,
              fomDato: "2024-01-01",
              tomDato: "2024-12-31",
            },
          ],
        },
      } as any,
    });
    expect(screen.getByText(/Rammeavtale om fjernarbeid/)).toBeInTheDocument();
  });

  it("kan krysse av og fjerne TWFA-avkrysning", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />, {
      preloadedState: {
        anmodningsperioder: {
          status: "OK",
          data: [
            {
              unntakFraBestemmelse: MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1A,
              fomDato: "2024-01-01",
              tomDato: "2024-12-31",
            },
          ],
        },
      } as any,
    });

    const checkbox = screen.getByRole("checkbox", { name: /Rammeavtale om fjernarbeid/i });
    expect(checkbox).not.toBeChecked();

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });
});

describe("VurderingArtikkel16Anmodning - trygdeavgift", () => {
  let props: any;

  const FO_883_2004_ART12_1 = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART12_1;

  const lagState = (toggle: boolean, skalBeregneTrygdeavgift?: boolean) =>
    ({
      featureToggle: { status: "OK", data: { [MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING]: toggle } },
      anmodningsperioder: {
        status: "OK",
        data: [
          {
            unntakFraBestemmelse: FO_883_2004_ART12_1,
            fomDato: "2026-01-01",
            tomDato: "2026-12-31",
            skalBeregneTrygdeavgift,
          },
        ],
      },
    }) as any;

  beforeEach(() => {
    vi.clearAllMocks();
    props = {
      tilstand: {
        unntaksvilkår: { begrunnelseKoder: ["BEGRUNNELSE"], begrunnelseFritekst: "", begrunnelseFritekstEngelsk: "" },
        muligeBegrunnelseValg: [],
        erIDirekteTilArtikkel16Flyt: false,
        harAvklaring: true,
      },
      bekreftOgFortsett: vi.fn(),
      tilbake: vi.fn(),
      oppdaterData: vi.fn(),
      slettData: vi.fn(),
      redigerbart: true,
      aktivtSteg: true,
      lagreVilkarHandler: vi.fn(),
      lagreAnmodningsperioderHandler: vi.fn().mockResolvedValue(undefined),
      byggAnmodningsperioderHandler: vi.fn().mockResolvedValue(undefined),
      lagreOgBestillAnmodningsperioder: vi.fn().mockResolvedValue(undefined),
    };
  });

  it("viser ikke valg om trygdeavgift når toggle er av", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />, { preloadedState: lagState(false) });
    expect(screen.queryByRole("group", { name: "Trygdeavgift" })).not.toBeInTheDocument();
  });

  it("viser Nei som standard med informasjon om at trygdeavgift ikke skal betales til NAV", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />, { preloadedState: lagState(true) });

    expect(screen.getByRole("radio", { name: "Nei" })).toBeChecked();
    expect(screen.getByText("Trygdeavgift skal ikke betales til NAV")).toBeInTheDocument();
  });

  it("viser lagret valg og informasjon om at trygdeavgift skal betales til NAV", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />, { preloadedState: lagState(true, true) });

    expect(screen.getByRole("radio", { name: "Ja" })).toBeChecked();
    expect(screen.getByText("Trygdeavgift skal betales til NAV")).toBeInTheDocument();
  });

  it("kan velge Ja", () => {
    renderWithProviders(<VurderingArtikkel16Anmodning {...props} />, { preloadedState: lagState(true) });

    fireEvent.click(screen.getByRole("radio", { name: "Ja" }));

    expect(screen.getByRole("radio", { name: "Ja" })).toBeChecked();
    expect(screen.getByText("Trygdeavgift skal betales til NAV")).toBeInTheDocument();
  });
});
