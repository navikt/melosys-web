import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../melosyskodeverk";

import { VurderingArtikkel16Vedtak } from "./vurderingArtikkel16Vedtak";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { reduxForm } from "redux-form";
import * as KV from "../../../../kodeverk";

vi.mock("../../../featuretoggle", () => ({
  useFeatureToggle: vi.fn(),
}));

const mocks = vi.hoisted(() => ({
  harValgtNorskArbeidsgiver: false,
  kontrollerFerdigbehandling: vi.fn(() => ({ type: "TEST_KONTROLL" })),
  fatt: vi.fn(() => () => Promise.resolve({})),
}));

vi.mock("../../../../ducks/flyt", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../ducks/flyt")>();
  return {
    flytSelectors: {
      ...original.flytSelectors,
      HarValgtNorskArbeidsgiverSelector: () => mocks.harValgtNorskArbeidsgiver,
    },
  };
});

vi.mock("../../../../ducks/kontroll", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../ducks/kontroll")>();
  return {
    ...original,
    kontrollOperations: {
      ...original.kontrollOperations,
      kontrollerFerdigbehandling: mocks.kontrollerFerdigbehandling,
    },
  };
});

vi.mock("../../../../ducks/vedtak", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../ducks/vedtak")>();
  return { ...original, vedtakOperations: { ...original.vedtakOperations, fatt: mocks.fatt } };
});

describe("VurderingArtikkel16Vedtak", () => {
  let props: any;

  beforeEach(() => {
    mocks.harValgtNorskArbeidsgiver = false;
    mocks.kontrollerFerdigbehandling.mockClear();
    mocks.fatt.mockClear();
    props = {
      anmodningsperiodesvar: {
        anmodningsperiodeSvarType: MKV.Koder.anmodningsperiodesvartyper.DELVIS_INNVILGELSE,
        endretPeriode: { fom: "datofom", tom: "datotom" },
        begrunnelseFritekst: "fritekst",
      },
      behandlingID: 1,
      tilbake: vi.fn(),
      redigerbart: true,
      formIsValid: true,
      behandlingstype: MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG,
      touch: vi.fn(),
      formValues: {
        vedtakstypebegrunnelse: MKV.Koder.begrunnelser.nyvurderingbakgrunner.FEIL_I_BEHANDLING,
        vedtakstype: MKV.Koder.vedtakstyper.KORRIGERINGSVEDTAK,
        vedtaksbrevFritekst: "Test",
      },
      validerMottatteOpplysninger: vi.fn().mockImplementation(() => Promise.resolve()),
      fattVedtak: vi.fn(),
      harFeilmeldinger: false,
      mottatteOpplysningerStatus: "OK",
      anmodningsperiode: {},
    };
  });

  const WrappedArtikkel16Vedtak = reduxForm({ form: KV.Form.ARTIKKEL_16_1_VEDTAK })(VurderingArtikkel16Vedtak as any);

  it("viser innvilgelse-komponent ved innvilgelse", () => {
    props.anmodningsperiodesvar.anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.INNVILGELSE;
    renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);
    const innvilgelseTekst = "Omfattet av norsk trygdelovgivning";
    expect(screen.getByText(innvilgelseTekst)).toBeInTheDocument();
  });

  it('viser "delvis innvilgelse"-komponent ved delvis innvilgelse', () => {
    props.anmodningsperiodesvar.anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.DELVIS_INNVILGELSE;
    renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);
    const delvisInnvilgelseTekst = "Delvis innvilgelse";
    expect(screen.getByText(delvisInnvilgelseTekst)).toBeInTheDocument();
  });

  it("viser avslag-komponent ved avslag", () => {
    props.anmodningsperiodesvar.anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.AVSLAG;
    renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);
    const avslagTekst = "Avslag";
    expect(screen.getByText(avslagTekst)).toBeInTheDocument();
  });

  it("viser feilmelding og hindrer vedtak når svar på anmodningen mangler", () => {
    props.anmodningsperiodesvar.anmodningsperiodeSvarType = null;
    renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);

    expect(
      screen.getByText("Det mangler svar på anmodningen. Vedtak kan ikke fattes før svaret er registrert."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeDisabled();
  });

  describe("orienteringsbrev til arbeidsgiver", () => {
    const label = "Send orienteringsbrev til arbeidsgiver/virksomhet";
    const preloadedState = { mottatteOpplysninger: { status: "OK", data: {} } };

    beforeEach(() => {
      mocks.harValgtNorskArbeidsgiver = true;
      props.anmodningsperiodesvar.anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.INNVILGELSE;
      props.behandlingstype = MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG;
      props.formValues = { ...props.formValues, vedtakstype: undefined, kopiTilArbeidsgiver: true };
      props.initialValues = { kopiTilArbeidsgiver: true };
    });

    it("viser avkrysset valg når norsk arbeidsgiver er valgt", () => {
      renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);

      expect(screen.getByRole("checkbox", { name: label })).toBeChecked();
    });

    it("viser ikke valget uten norsk arbeidsgiver", () => {
      mocks.harValgtNorskArbeidsgiver = false;

      renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);

      expect(screen.queryByRole("checkbox", { name: label })).not.toBeInTheDocument();
    });

    it("ignorerer kontroll av opphørt arbeidsgiver og sender ikke kopi når valget er fjernet", async () => {
      props.formValues = { ...props.formValues, kopiTilArbeidsgiver: false };
      props.initialValues = { kopiTilArbeidsgiver: false };

      renderWithProviders(<WrappedArtikkel16Vedtak {...props} aktivtSteg />, { preloadedState });

      await waitFor(() =>
        expect(mocks.kontrollerFerdigbehandling).toHaveBeenCalledWith(
          expect.objectContaining({
            kontrollerSomSkalIgnoreres: [MKV.Koder.begrunnelser.kontroll_begrunnelser.OPPHØRT_ARBEIDSGIVER],
          }),
        ),
      );

      await userEvent.click(screen.getByRole("button", { name: "Fatt vedtak" }));

      await waitFor(() =>
        expect(mocks.fatt).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ kopiTilArbeidsgiver: false }),
        ),
      );
    });
  });

  describe("når perioden er valgt i periodesteget", () => {
    const forkortCheckbox = "Lovvalget innvilges for en kortere periode";
    const preloadedState = {
      lovvalgsperioder: { status: "OK", data: [{ fomDato: "2026-03-01", tomDato: "2026-09-30" }] },
    } as any;

    it.each([
      MKV.Koder.anmodningsperiodesvartyper.INNVILGELSE,
      MKV.Koder.anmodningsperiodesvartyper.DELVIS_INNVILGELSE,
    ])("skjuler forkorting og viser lovvalgsperioden ved %s", (svartype) => {
      props.anmodningsperiodesvar.anmodningsperiodeSvarType = svartype;
      renderWithProviders(<WrappedArtikkel16Vedtak {...props} periodeErValgtIPeriodesteg />, { preloadedState });

      expect(screen.queryByRole("checkbox", { name: forkortCheckbox })).not.toBeInTheDocument();
      expect(screen.getByText("01.03.2026")).toBeInTheDocument();
      expect(screen.getByText("30.09.2026")).toBeInTheDocument();
    });

    it("viser forkorting ellers", () => {
      renderWithProviders(<WrappedArtikkel16Vedtak {...props} />, { preloadedState });

      expect(screen.getByRole("checkbox", { name: forkortCheckbox })).toBeInTheDocument();
    });
  });

  it("snapshot test", () => {
    const { container } = renderWithProviders(<WrappedArtikkel16Vedtak {...props} />);
    expect(container).toMatchSnapshot();
  });
});
