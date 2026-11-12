import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";

import * as MKV from "@navikt/melosys-kodeverk";

import { reduxForm } from "redux-form";
import { VurderingArtikkel13_x_vedtak } from "./vurderingArtikkel13_x_vedtak";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import * as KV from "../../../../kodeverk";

vi.mock("../../../featuretoggle", () => ({
  useFeatureToggle: vi.fn(),
}));

describe("VurderingArtikkel13_x_Vedtak", () => {
  const props = {
    tilstand: {
      overskrift: "Omfattet av norsk lovgivning, etter artikkel 13, nr 1, a",
    },
    redigerbart: true,
    behandlingID: 4,
    lovvalgsperiode: {},
    endreLovvalgsPeriode: vi.fn(),
    tilbake: vi.fn(),
    formIsValid: true,
    formValues: {},
    form: "form",
    touchAll: vi.fn(),
    handleSubmit: vi.fn(),
    byggLovvalgsperioder: vi.fn(),
    lagreLovvalgsperioder: vi.fn(),
    kontrollerFerdigbehandling: vi.fn(),
    // @ts-expect-error Property 'Koder' does not exist on type
    behandlingstype: MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG,
    harLandSomKreverSED: true,
    soknadsperiode: { tom: "", fom: "" },
    validerMottatteOpplysninger: vi.fn(),
    fattVedtak: vi.fn(),
    harFeilmeldinger: false,
    mottatteOpplysningerStatus: "OK",
  };

  const WrappedVurderingArtikkel13_x_vedtak = reduxForm({ form: KV.Form.ARTIKKEL_13_X_VEDTAK })(
    VurderingArtikkel13_x_vedtak as any,
  ) as any;

  it("kaller handleSubmit ved submit-event", () => {
    const { container } = renderWithProviders(<WrappedVurderingArtikkel13_x_vedtak {...props} />);
    fireEvent.submit(container.querySelector("form")!);
    expect(props.handleSubmit).toHaveBeenCalledTimes(1);
  });

  it("snapshot test", () => {
    const { container } = renderWithProviders(<WrappedVurderingArtikkel13_x_vedtak {...props} />);
    expect(container).toMatchSnapshot();
  });

  it("viser ikke lovvalgsperiode når den velges i periodesteget", () => {
    renderWithProviders(<WrappedVurderingArtikkel13_x_vedtak {...props} visPeriode={false} />);

    expect(screen.queryByText("Lovvalgsperiode")).not.toBeInTheDocument();
    expect(screen.queryByText("Lovvalget innvilges for en kortere periode")).not.toBeInTheDocument();
  });
});
