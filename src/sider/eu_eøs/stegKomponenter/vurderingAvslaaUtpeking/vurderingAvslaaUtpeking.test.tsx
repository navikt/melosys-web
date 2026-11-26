import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import VurderingAvslaaUtpeking from "./vurderingAvslaaUtpeking";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";

describe("VurderingAvslaaUtpeking", () => {
  let props: any;
  const initialReduxState = {
    behandlinger: {
      data: {
        behandlingID: 4,
      },
    },
  };

  const renderSkjema = () =>
    renderWithProviders(<VurderingAvslaaUtpeking {...props} />, { preloadedState: initialReduxState });
  const sendKnapp = () => screen.getByRole("button", { name: "Avslutt og send SED" });

  beforeEach(() => {
    props = {
      redigerbart: true,
      avvisUtpeking: vi.fn().mockResolvedValue(undefined),
      tilbake: vi.fn(),
    };
  });

  it("viser felter, landvelger og dokumentliste", () => {
    renderSkjema();

    expect(screen.getByRole("textbox", { name: "Begrunnelse til utenlandsk myndighet (engelsk)" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Ytterligere informasjon (valgfri)" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Ja" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Nei" })).toBeInTheDocument();
    expect(screen.getByLabelText("Foreslå nytt lovvalgsland (valgfri)")).toBeInTheDocument();
    expect(screen.getByText("SED A004")).toBeInTheDocument();
  });

  it("viser feilmeldinger ved forhåndsvisning når påkrevde felter mangler", async () => {
    renderSkjema();

    fireEvent.mouseDown(screen.getByText("SED A004"));

    expect(await screen.findByText("Oppgi en begrunnelse")).toBeInTheDocument();
    expect(screen.getByText("Velg om anmodning om mer informasjon vil bli sendt")).toBeInTheDocument();
  });

  it("sender avvisning når påkrevde felter er fylt ut", async () => {
    const user = userEvent.setup();
    renderSkjema();
    expect(sendKnapp()).toBeDisabled();

    await user.type(
      screen.getByRole("textbox", { name: "Begrunnelse til utenlandsk myndighet (engelsk)" }),
      "Not approved",
    );
    await user.click(screen.getByRole("radio", { name: "Nei" }));
    await waitFor(() => expect(sendKnapp()).toBeEnabled());
    await user.click(sendKnapp());

    await waitFor(() =>
      expect(props.avvisUtpeking).toHaveBeenCalledWith({
        fritekst: null,
        nyttLovvalgsland: null,
        begrunnelseUtenlandskMyndighet: "Not approved",
        vilSendeAnmodningOmMerInformasjon: false,
      }),
    );
  });

  it("viser ikke feltene når steget ikke er redigerbart", () => {
    props.redigerbart = false;
    renderSkjema();

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(sendKnapp()).toBeDisabled();
  });
});
