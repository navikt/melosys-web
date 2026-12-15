import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../melosyskodeverk";

import { VurderingArtikkel16Vedtak } from "./vurderingArtikkel16Vedtak";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { STATUS } from "../../../../services";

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

vi.mock("../../../../ducks/lovvalgsperioder", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../ducks/lovvalgsperioder")>();
  return {
    ...original,
    lovvalgsperioderOperations: { ...original.lovvalgsperioderOperations, hent: () => ({ type: "TEST_HENT" }) },
  };
});

vi.mock("../../../../ducks/vedtak", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../ducks/vedtak")>();
  return { ...original, vedtakOperations: { ...original.vedtakOperations, fatt: mocks.fatt } };
});

describe("VurderingArtikkel16Vedtak", () => {
  let props: any;
  let anmodningsperiodeSvarType: string | null;
  let behandlingstype: string;

  const periode = { fomDato: "2031-01-01", tomDato: "2031-12-31" };

  const lagState = (ekstra: object = {}) => ({
    behandlinger: { data: { behandlingID: 1, oppsummering: { behandlingstype: { kode: behandlingstype } } } },
    behandlingsresultat: { data: { begrunnelseKoder: [], begrunnelseFritekst: "Test" } },
    anmodningsperioder: { data: [periode] },
    lovvalgsperioder: { data: [periode] },
    anmodningsperiodesvar: {
      status: STATUS.OK,
      data: {
        anmodningsperiodeSvarType,
        endretPeriode: { fom: periode.fomDato, tom: periode.tomDato },
        begrunnelseFritekst: "fritekst",
      },
    },
    ...ekstra,
  });

  const renderVedtak = (ekstraProps: object = {}, ekstraState: object = {}) =>
    renderWithProviders(<VurderingArtikkel16Vedtak {...props} {...ekstraProps} />, {
      preloadedState: lagState(ekstraState),
    });

  beforeEach(() => {
    mocks.harValgtNorskArbeidsgiver = false;
    mocks.kontrollerFerdigbehandling.mockClear();
    mocks.fatt.mockClear();
    anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.DELVIS_INNVILGELSE;
    behandlingstype = MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG;
    props = {
      tilbake: vi.fn(),
      redigerbart: true,
      validerMottatteOpplysninger: vi.fn().mockImplementation(() => Promise.resolve()),
      harFeilmeldinger: false,
    };
  });

  it("viser innvilgelse-komponent ved innvilgelse", () => {
    anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.INNVILGELSE;
    renderVedtak();
    const innvilgelseTekst = "Omfattet av norsk trygdelovgivning";
    expect(screen.getByText(innvilgelseTekst)).toBeInTheDocument();
  });

  it('viser "delvis innvilgelse"-komponent ved delvis innvilgelse', () => {
    anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.DELVIS_INNVILGELSE;
    renderVedtak();
    const delvisInnvilgelseTekst = "Delvis innvilgelse";
    expect(screen.getByText(delvisInnvilgelseTekst)).toBeInTheDocument();
  });

  it("viser avslag-komponent ved avslag", () => {
    anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.AVSLAG;
    renderVedtak();
    const avslagTekst = "Avslag";
    expect(screen.getByText(avslagTekst)).toBeInTheDocument();
  });

  it("viser feilmelding og hindrer vedtak når svar på anmodningen mangler", () => {
    anmodningsperiodeSvarType = null;
    renderVedtak();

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
      anmodningsperiodeSvarType = MKV.Koder.anmodningsperiodesvartyper.INNVILGELSE;
    });

    it("viser valget uten avkrysning når norsk arbeidsgiver er valgt", () => {
      renderVedtak();

      expect(screen.getByRole("checkbox", { name: label })).not.toBeChecked();
    });

    it("viser ikke valget uten norsk arbeidsgiver", () => {
      mocks.harValgtNorskArbeidsgiver = false;

      renderVedtak();

      expect(screen.queryByRole("checkbox", { name: label })).not.toBeInTheDocument();
    });

    it("ignorerer kontroll av opphørt arbeidsgiver og sender ikke kopi når valget er fjernet", async () => {
      renderVedtak({ aktivtSteg: true }, preloadedState);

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

  describe("når flyten har trygdeavgiftssteg", () => {
    const forkortCheckbox = "Lovvalget innvilges for en kortere periode";

    it.each([
      MKV.Koder.anmodningsperiodesvartyper.INNVILGELSE,
      MKV.Koder.anmodningsperiodesvartyper.DELVIS_INNVILGELSE,
    ])("skjuler forkorting ved %s", (svartype) => {
      anmodningsperiodeSvarType = svartype;
      renderVedtak({ harTrygdeavgiftssteg: true });

      expect(screen.queryByRole("checkbox", { name: forkortCheckbox })).not.toBeInTheDocument();
    });

    it("viser forkorting ellers", () => {
      renderVedtak();

      expect(screen.getByRole("checkbox", { name: forkortCheckbox })).toBeInTheDocument();
    });
  });

  it("snapshot test", () => {
    const { container } = renderVedtak();
    expect(container).toMatchSnapshot();
  });
});
