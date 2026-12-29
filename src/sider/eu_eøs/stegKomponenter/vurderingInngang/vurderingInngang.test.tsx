import { ComponentProps } from "react";

import { screen } from "@testing-library/react";

import MKV from "../../../../melosyskodeverk";

import { VurderingInngang } from "./vurderingInngang";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";

vi.mock("@apollo/client/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@apollo/client/react")>()),
  useQuery: () => ({
    data: {
      hentSaksopplysninger: {
        persondata: {
          statsborgerskap: [{ land: "NO" }],
        },
      },
    },
  }),
}));

describe("VurderingInngang", () => {
  const initialStore = (behandlingstema: string, landkoder: string[], flereLandUkjentHvilke: boolean) => ({
    behandlinger: {
      status: "",
      data: {
        oppsummering: {
          behandlingstema: {
            kode: behandlingstema,
          },
        },
      },
      behandlingID: 4,
    },
    mottatteOpplysninger: {
      status: "",
      data: {
        data: {
          soeknadsland: {
            landkoder,
            flereLandUkjentHvilke,
          },
          periode: {
            fom: "2020-01-01",
            tom: "2020-12-31",
          },
        },
      },
    },
  });

  let props: ComponentProps<typeof VurderingInngang>;

  beforeEach(() => {
    props = {
      bekreftOgFortsett: vi.fn(),
      redigerbart: true,
      inngangsvilkaar: {
        vilkaar: MKV.Koder.vilkaar.FO_883_2004_INNGANGSVILKAAR,
        oppfylt: true,
        begrunnelseKoder: [],
        begrunnelseFritekst: "Begrunnelse",
        begrunnelseFritekstEngelsk: null,
      },
      oppfyllerInngangsvilkar: true,
    };
  });

  describe("knapp for å gå videre i stegvelger", () => {
    it("er ikke disabled dersom redigerbart er true", () => {
      renderWithProviders(<VurderingInngang {...props} />, {
        preloadedState: initialStore("", ["DK"], false),
      });

      expect(screen.getByRole("button", { name: "Bekreft og fortsett" })).not.toBeDisabled();
    });

    it("er disabled dersom redigerbart er false", () => {
      props.redigerbart = false;

      renderWithProviders(<VurderingInngang {...props} />, {
        preloadedState: initialStore("", ["DK"], false),
      });

      expect(screen.getByRole("button", { name: "Bekreft og fortsett" })).toBeDisabled();
    });
  });

  it("Viser feilmelding ved flere valgte land og ikke tema ARBEID_FLERE_LAND", async () => {
    renderWithProviders(<VurderingInngang {...props} />, {
      preloadedState: initialStore(MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER, ["DK", "SE"], false),
    });

    expect(
      await screen.findByText("Du har valgt et behandlingstema som kun tillater ett arbeidsland"),
    ).toBeInTheDocument();
  });

  it("Viser ikke feilmelding ved flere valgte land og tema ARBEID_TJENESTEPERSON_ELLER_FLY", () => {
    renderWithProviders(<VurderingInngang {...props} />, {
      preloadedState: initialStore(
        MKV.Koder.behandlinger.behandlingstema.ARBEID_TJENESTEPERSON_ELLER_FLY,
        ["SE", "DK", "FI"],
        false,
      ),
    });

    expect(
      screen.queryByText("Du har valgt et behandlingstema som kun tillater ett arbeidsland"),
    ).not.toBeInTheDocument();
  });

  it("Viser feilmelding ved flereLandUkjentHvilke og ikke tema ARBEID_FLERE_LAND", async () => {
    renderWithProviders(<VurderingInngang {...props} />, {
      preloadedState: initialStore(MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER, [], true),
    });

    expect(
      await screen.findByText("Du har valgt et behandlingstema som kun tillater ett arbeidsland"),
    ).toBeInTheDocument();
  });

  it("Viser feilmelding ved ett valgt land og tema ARBEID_FLERE_LAND", async () => {
    renderWithProviders(<VurderingInngang {...props} />, {
      preloadedState: initialStore(MKV.Koder.behandlinger.behandlingstema.ARBEID_FLERE_LAND, ["DK"], false),
    });

    expect(
      await screen.findByText("Det er påkrevd med to eller flere land for valgt behandlingstema"),
    ).toBeInTheDocument();
  });

  it("Viser feilmelding ved ingen valgt land", async () => {
    renderWithProviders(<VurderingInngang {...props} />, {
      preloadedState: initialStore("", [], false),
    });

    expect(await screen.findByText("Det mangler periode og/eller land")).toBeInTheDocument();
  });
});
