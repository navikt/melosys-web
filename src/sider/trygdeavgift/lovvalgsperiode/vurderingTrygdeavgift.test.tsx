import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../../../ducks/test-utils/renderWithProviders";
import MKV from "../../../melosyskodeverk";
import { STATUS } from "../../../services";
import { MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER } from "../../../featuretoggle/toggleNavn";
import { VurderingTrygdeavgift } from "./vurderingTrygdeavgift";
import * as Api from "../../../services/api";
import { useFeatureToggle } from "../../../featuretoggle";
import TrygdeavgiftsperioderTabell from "../../../felleskomponenter/trygdeavgift/komponenter/trygdeavgiftsperioderTabell";
import * as LovvalgsperiodeTypes from "../../../ducks/lovvalgsperioder/types";

vi.mock("../../../services/api", () => ({
  Trygdeavgift: {
    hentBeregnetTrygdeavgift: vi.fn(),
    hentOpprinneligTrygdeavgiftsgrunnlag: vi.fn(),
    beregnTrygdeavgiftsperioder: vi.fn(),
  },
}));

vi.mock("../../../featuretoggle", () => ({
  useFeatureToggle: vi.fn(),
}));

vi.mock("../../../felleskomponenter/trygdeavgift/komponenter/skatteforholdsperioder", () => ({
  Skatteforholdsperioder: () => <div data-testid="skatteforholdsperioder">Skatteforholdsperioder</div>,
}));

vi.mock("../../../felleskomponenter/trygdeavgift/komponenter/inntektskilder", () => ({
  Inntektskilder: () => <div data-testid="inntektskilder">Inntektskilder</div>,
}));

vi.mock("../../../felleskomponenter/trygdeavgift/komponenter/trygdeavgiftsperioderTabell", () => ({
  default: vi.fn(() => <div data-testid="trygdeavgiftstabell">TrygdeavgiftsperioderTabell</div>),
}));

const createMockBeregnetTrygdeavgift = (overrides = {}) => ({
  trygdeavgiftsperioder: [],
  trygdeavgiftsgrunnlag: {
    skatteforholdsperioder: [],
    inntektskilder: [],
  },
  ...overrides,
});

const createMockLovvalgsperiode = (overrides = {}) => ({
  fomDato: "2024-01-01",
  tomDato: "2024-12-31",
  lovvalgsbestemmelse: "ART_11_3_A",
  tilleggBestemmelse: null,
  lovvalgsland: "NO",
  innvilgelsesResultat: MKV.Koder.innvilgelsesResultat.INNVILGET,
  trygdeDekning: null,
  medlemskapstype: MKV.Koder.medlemskapstyper.PLIKTIG,
  medlemskapsperiodeID: 1,
  periodeID: 100,
  ...overrides,
});

const createMockMedlemskapsperiode = (overrides = {}) => ({
  id: 1,
  fomDato: "2024-01-01",
  tomDato: "2024-12-31",
  bestemmelse: "FTRL_2_2",
  innvilgelsesResultat: MKV.Koder.innvilgelsesResultat.INNVILGET,
  trygdedekning: "FTRL_2_2",
  medlemskapstype: MKV.Koder.medlemskapstyper.PLIKTIG,
  ...overrides,
});

interface CreateStateOptions {
  behandlingstype?: string;
  redigerbart?: boolean;
  medlemskapsperioder?: any[];
  sakstype?: string;
  lovvalgsperioder?: any[];
  lovvalgsperioderStatus?: string;
}

const createState = ({
  behandlingstype = MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG,
  redigerbart = true,
  medlemskapsperioder = [createMockMedlemskapsperiode()],
  sakstype = MKV.Koder.sakstyper.EU_EOS,
  lovvalgsperioder = [createMockLovvalgsperiode()],
  lovvalgsperioderStatus = STATUS.OK,
}: CreateStateOptions = {}) => ({
  behandlinger: {
    status: STATUS.OK,
    data: {
      behandlingID: 1,
      redigerbart,
      oppsummering: {
        behandlingstype: { kode: behandlingstype },
      },
    },
  },
  fagsaker: {
    status: STATUS.OK,
    data: {
      sakstype: { kode: sakstype },
    },
  },
  medlemskapsperioder: {
    status: STATUS.OK,
    data: {
      medlemskapsperioder,
    },
  },
  lovvalgsperioder: {
    status: lovvalgsperioderStatus,
    data: lovvalgsperioder,
  },
});

const defaultProps = {
  bekreft: vi.fn(),
  tilbake: vi.fn(),
  aktivtSteg: true,
  oppdaterStatus: vi.fn(),
};

interface VurderingTrygdeavgiftProps {
  bekreft: () => void;
  tilbake: () => void;
  aktivtSteg: boolean;
  oppdaterStatus: (isValid: boolean) => void;
  gyldigTrygdeavtaleSteg?: boolean;
}

const renderComponent = (
  stateOverrides: CreateStateOptions = {},
  propsOverrides: Partial<VurderingTrygdeavgiftProps> = {},
) =>
  renderWithProviders(<VurderingTrygdeavgift {...defaultProps} {...propsOverrides} />, {
    preloadedState: createState(stateOverrides),
  });

// Gyldig uten utfylling: alle perioder er fra tidligere år, og trygdeavgift for tidligere år skal ikke beregnes.
const renderGyldigSteg = (sakstype: string, propsOverrides: Partial<VurderingTrygdeavgiftProps> = {}) => {
  vi.mocked(useFeatureToggle).mockImplementation(
    (toggle) => toggle === MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER,
  );
  return renderComponent(
    { sakstype, lovvalgsperioder: [createMockLovvalgsperiode({ fomDato: "2020-01-01", tomDato: "2020-12-31" })] },
    propsOverrides,
  );
};

describe("VurderingTrygdeavgift (lovvalgsperiode)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useFeatureToggle).mockImplementation(() => false);
    vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(createMockBeregnetTrygdeavgift() as any);
    vi.mocked(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).mockResolvedValue({
      skatteforholdsperioder: [],
      inntektskilder: [],
    });
    vi.mocked(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).mockResolvedValue(createMockBeregnetTrygdeavgift() as any);
  });

  describe("rendering", () => {
    it("rendrer ingenting når steget ikke er aktivt", async () => {
      const { container } = renderComponent({}, { aktivtSteg: false });

      expect(container.firstChild).toBeNull();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });

    it("viser heading når steget er aktivt", async () => {
      renderComponent();

      expect(screen.getByRole("heading", { name: "Trygdeavgift" })).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });

    it("viser info når lovvalgsperioden mangler sluttdato", async () => {
      renderComponent({
        lovvalgsperioder: [createMockLovvalgsperiode({ tomDato: undefined })],
        redigerbart: false,
      });

      expect(screen.getByText(/Trygdeavgift kan ikke beregnes for lovvalgsperiode uten sluttdato/)).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });
  });

  describe("feature toggles", () => {
    it("viser advarsel når tidligere år skal skjules", async () => {
      vi.mocked(useFeatureToggle).mockImplementation(
        (toggle) => toggle === MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER,
      );

      renderComponent({
        lovvalgsperioder: [createMockLovvalgsperiode({ fomDato: "2020-01-01", tomDato: "2020-12-31" })],
      });

      expect(screen.getByText(/Trygdeavgift for tidligere år skal fastsettes på årsavregning/)).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });
  });

  describe("API-kall", () => {
    it("henter opprinnelig trygdeavgiftsgrunnlag ved ny vurdering når skatteforholdsperioder er tom", async () => {
      renderComponent({
        behandlingstype: MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
      });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).toHaveBeenCalled();
      });
    });

    it("kaller hentBeregnetTrygdeavgift ved rendering", async () => {
      renderComponent();

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalledWith(1);
      });
    });
  });

  describe("periodevalg - bruker verdier fra lovvalgsperiode", () => {
    it("bruker lovvalgsperiode datoer i beregning", async () => {
      const lovvalgsperiodeDates = { fomDato: "2024-03-01", tomDato: "2024-09-30" };

      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(
        createMockBeregnetTrygdeavgift({
          trygdeavgiftsgrunnlag: {
            skatteforholdsperioder: [{ ...lovvalgsperiodeDates, skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
            inntektskilder: [
              {
                type: "ARBEIDSINNTEKT",
                arbeidsgiversavgiftBetales: false,
                avgiftspliktigInntekt: 50000,
                ...lovvalgsperiodeDates,
                erMaanedsbelop: true,
              },
            ],
          },
        }) as any,
      );

      renderComponent({
        lovvalgsperioder: [createMockLovvalgsperiode(lovvalgsperiodeDates)],
      });

      await waitFor(() => {
        expect(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).toHaveBeenCalled();
      });

      const [, payload] = vi.mocked(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).mock.calls[0];
      expect(payload.skatteforholdsperioder[0].fomDato).toBe(lovvalgsperiodeDates.fomDato);
      expect(payload.skatteforholdsperioder[0].tomDato).toBe(lovvalgsperiodeDates.tomDato);
      expect(payload.inntektskilder[0].fomDato).toBe(lovvalgsperiodeDates.fomDato);
      expect(payload.inntektskilder[0].tomDato).toBe(lovvalgsperiodeDates.tomDato);
    });
  });

  describe("endret lovvalgsperiode", () => {
    const lagretGrunnlag = (fomDato: string, tomDato: string) =>
      createMockBeregnetTrygdeavgift({
        trygdeavgiftsgrunnlag: {
          skatteforholdsperioder: [{ fomDato, tomDato, skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
          inntektskilder: [
            {
              type: "ARBEIDSINNTEKT",
              arbeidsgiversavgiftBetales: false,
              avgiftspliktigInntekt: 50000,
              fomDato,
              tomDato,
              erMaanedsbelop: true,
            },
          ],
        },
      });

    const endreLovvalgsperiode = (store: any, overrides: object) =>
      act(() => {
        store.dispatch({ type: LovvalgsperiodeTypes.OK, data: [createMockLovvalgsperiode(overrides)] });
      });

    const renderOgEndrePeriode = async (stateOverrides: CreateStateOptions = {}) => {
      const { store, rerender } = renderComponent(stateOverrides, { aktivtSteg: false });
      await waitFor(() => expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled());
      await act(async () => {});

      endreLovvalgsperiode(store, { tomDato: "2024-06-30" });
      rerender(<VurderingTrygdeavgift {...defaultProps} aktivtSteg />);
    };

    it("tømmer skjemaet og beregningen når perioden forkortes, som i FTRL", async () => {
      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue({
        ...lagretGrunnlag("2024-01-01", "2024-12-31"),
        trygdeavgiftsperioder: [
          {
            fom: "2024-01-01",
            tom: "2024-12-31",
            trygdedekning: "FULL_DEKNING_EOSFO",
            inntektskildetype: "ARBEIDSINNTEKT",
            avgiftssats: 7.7,
            avgiftPerMd: 3850,
            beregningsregel: "ORDINÆR",
          },
        ],
      } as any);

      await renderOgEndrePeriode();

      await waitFor(() => expect(defaultProps.oppdaterStatus).toHaveBeenLastCalledWith(false));
      await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).not.toHaveBeenCalled();
      expect(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).not.toHaveBeenCalled();
      expect(screen.queryByTestId("trygdeavgiftstabell")).not.toBeInTheDocument();
      expect(screen.queryByText(/kan ikke starte før eller slutte etter/)).not.toBeInTheDocument();
    });

    it("henter opprinnelig grunnlag ved ny vurdering når perioden endres, som i FTRL", async () => {
      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(
        lagretGrunnlag("2024-01-01", "2024-12-31") as any,
      );

      await renderOgEndrePeriode({ behandlingstype: MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING });

      await waitFor(() => expect(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).toHaveBeenCalledTimes(1));
    });

    it("endrer ikke skjemaet når lovvalgsperioden hentes på nytt med samme datoer", async () => {
      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(
        lagretGrunnlag("2024-03-01", "2024-09-30") as any,
      );
      const { store, rerender } = renderComponent({}, { aktivtSteg: false });
      await waitFor(() => expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled());
      await act(async () => {});

      endreLovvalgsperiode(store, {});
      rerender(<VurderingTrygdeavgift {...defaultProps} aktivtSteg />);

      await waitFor(() => expect(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).toHaveBeenCalled());
      const [, payload] = vi.mocked(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).mock.calls.at(-1)!;
      expect(payload.skatteforholdsperioder[0]).toMatchObject({ fomDato: "2024-03-01", tomDato: "2024-09-30" });
    });
  });

  describe("manglende innbetaling når inneværende år er opphørt", () => {
    const iFjor = new Date().getFullYear() - 1;
    const iÅr = iFjor + 1;

    it("viser ikke periodefeil fra det skjulte opprinnelige grunnlaget", async () => {
      vi.mocked(useFeatureToggle).mockImplementation(
        (toggle) => toggle === MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER,
      );
      vi.mocked(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).mockResolvedValue({
        skatteforholdsperioder: [
          { fomDato: `${iFjor}-01-01`, tomDato: `${iÅr}-12-31`, skatteplikttype: "IKKE_SKATTEPLIKTIG" },
        ],
        inntektskilder: [
          {
            type: "ARBEIDSINNTEKT",
            arbeidsgiversavgiftBetales: false,
            avgiftspliktigInntekt: 50000,
            fomDato: `${iFjor}-01-01`,
            tomDato: `${iÅr}-12-31`,
            erMaanedsbelop: true,
          },
        ],
      });

      renderComponent({
        behandlingstype: MKV.Koder.behandlinger.behandlingstyper.MANGLENDE_INNBETALING_TRYGDEAVGIFT,
        lovvalgsperioder: [
          createMockLovvalgsperiode({ fomDato: `${iFjor}-01-01`, tomDato: `${iFjor}-12-31` }),
          createMockLovvalgsperiode({
            periodeID: 101,
            fomDato: `${iÅr}-01-01`,
            tomDato: `${iÅr}-12-31`,
            innvilgelsesResultat: MKV.Koder.innvilgelsesResultat.OPPHØRT,
          }),
        ],
      });

      await waitFor(() => expect(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).toHaveBeenCalled());
      await waitFor(() => expect(defaultProps.oppdaterStatus).toHaveBeenLastCalledWith(true));
      expect(screen.queryByText(/kan ikke starte før eller slutte etter/)).not.toBeInTheDocument();
    });

    it("skjuler ikke en lagret beregning selv om feltene er skjult", async () => {
      vi.mocked(useFeatureToggle).mockImplementation(
        (toggle) => toggle === MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER,
      );
      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(
        createMockBeregnetTrygdeavgift({
          trygdeavgiftsperioder: [
            {
              fom: `${iFjor}-01-01`,
              tom: `${iFjor}-12-31`,
              trygdedekning: "FULL_DEKNING",
              inntektskildetype: "ARBEIDSINNTEKT",
              avgiftssats: 7.7,
              avgiftPerMd: 3850,
              beregningsregel: "ORDINÆR",
            },
          ],
          trygdeavgiftsgrunnlag: {
            skatteforholdsperioder: [
              { fomDato: `${iFjor}-01-01`, tomDato: `${iFjor}-12-31`, skatteplikttype: "IKKE_SKATTEPLIKTIG" },
            ],
            inntektskilder: [],
          },
        }) as any,
      );

      renderComponent({
        lovvalgsperioder: [
          createMockLovvalgsperiode({ fomDato: `${iFjor}-01-01`, tomDato: `${iFjor}-12-31` }),
          createMockLovvalgsperiode({
            periodeID: 101,
            fomDato: `${iÅr}-01-01`,
            tomDato: `${iÅr}-12-31`,
            innvilgelsesResultat: MKV.Koder.innvilgelsesResultat.OPPHØRT,
          }),
        ],
      });

      expect(await screen.findByTestId("trygdeavgiftstabell")).toBeInTheDocument();
    });
  });

  describe("EØS-spesifikk oppførsel", () => {
    it("rendrer korrekt for EU_EOS sakstype med EØS-toggle aktivert", async () => {
      renderComponent();

      expect(screen.getByRole("heading", { name: "Trygdeavgift" })).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });

    it("rendrer korrekt for EU_EOS sakstype uten EØS-toggle", async () => {
      vi.mocked(useFeatureToggle).mockReturnValue(false);

      renderComponent();

      expect(screen.getByRole("heading", { name: "Trygdeavgift" })).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });
  });

  describe("ny vurdering tekst", () => {
    it("viser ny vurdering tekst for NY_VURDERING behandlingstype", async () => {
      renderComponent({
        behandlingstype: MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
      });

      expect(
        screen.getByText(/Ved ny vurdering vises tidligere perioder med skatteforhold og inntekt/),
      ).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });

    it("viser ikke ny vurdering tekst for FØRSTEGANG behandlingstype", async () => {
      renderComponent();

      expect(
        screen.queryByText(/Ved ny vurdering vises tidligere perioder med skatteforhold og inntekt/),
      ).not.toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });

    it("skjuler ny vurdering tekst når ikke redigerbart", async () => {
      renderComponent({
        behandlingstype: MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
        redigerbart: false,
      });

      expect(
        screen.queryByText(/Ved ny vurdering vises tidligere perioder med skatteforhold og inntekt/),
      ).not.toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });

    it("viser ny vurdering tekst for MANGLENDE_INNBETALING_TRYGDEAVGIFT behandlingstype", async () => {
      renderComponent({
        behandlingstype: MKV.Koder.behandlinger.behandlingstyper.MANGLENDE_INNBETALING_TRYGDEAVGIFT,
      });

      expect(
        screen.getByText(/Ved ny vurdering vises tidligere perioder med skatteforhold og inntekt/),
      ).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });
  });

  describe("seksjon-synlighet", () => {
    it("viser skatteforholdsperioder-seksjon når lovvalgsperiode har fom og tom", async () => {
      renderComponent();

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
      expect(screen.getByText("Oppgi informasjon om brukers skatteforhold")).toBeInTheDocument();
      expect(screen.getByTestId("skatteforholdsperioder")).toBeInTheDocument();
    });

    it("skjuler skatteforholdsperioder og inntektskilder når lovvalgsperiode har åpen sluttdato", async () => {
      renderComponent({
        lovvalgsperioder: [createMockLovvalgsperiode({ tomDato: undefined })],
      });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
      expect(screen.queryByText("Oppgi informasjon om brukers skatteforhold")).not.toBeInTheDocument();
      expect(screen.queryByTestId("skatteforholdsperioder")).not.toBeInTheDocument();
      expect(screen.queryByText("Oppgi informasjon om brukers inntekt")).not.toBeInTheDocument();
      expect(screen.queryByTestId("inntektskilder")).not.toBeInTheDocument();
    });

    it("viser inntektskilder-seksjon når skatteforhold ikke er skattepliktig i hele perioden", async () => {
      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(
        createMockBeregnetTrygdeavgift({
          trygdeavgiftsgrunnlag: {
            skatteforholdsperioder: [
              { fomDato: "2024-01-01", tomDato: "2024-12-31", skatteplikttype: "IKKE_SKATTEPLIKTIG" },
            ],
            inntektskilder: [],
          },
        }) as any,
      );

      renderComponent();

      await waitFor(() => {
        expect(screen.getByTestId("inntektskilder")).toBeInTheDocument();
      });
      expect(screen.getByText("Oppgi informasjon om brukers inntekt")).toBeInTheDocument();
    });
  });

  describe("knapper", () => {
    it("bekreft-knapp er disabled når ikke redigerbart", async () => {
      renderComponent({ redigerbart: false });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
      expect(screen.getByRole("button", { name: "Bekreft og fortsett" })).toBeDisabled();
    });

    it("tilbake-knapp er disabled når ikke redigerbart", async () => {
      renderComponent({ redigerbart: false });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
      expect(screen.getByRole("button", { name: "Tilbake" })).toBeDisabled();
    });

    it("EU/EØS: bekreft-knapp er på når steget er gyldig", async () => {
      renderGyldigSteg(MKV.Koder.sakstyper.EU_EOS);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Bekreft og fortsett" })).toBeEnabled();
      });
    });

    it("Avtaleland: bekreft-knapp er av når steget er gyldig, men ikke FERDIG i melosys-trygdeavtale", async () => {
      renderGyldigSteg(MKV.Koder.sakstyper.TRYGDEAVTALE, { gyldigTrygdeavtaleSteg: false });

      await waitFor(() => {
        expect(defaultProps.oppdaterStatus).toHaveBeenLastCalledWith(true);
      });
      expect(screen.getByRole("button", { name: "Bekreft og fortsett" })).toBeDisabled();
    });

    it("Avtaleland: bekreft-knapp er på når steget er gyldig og FERDIG i melosys-trygdeavtale", async () => {
      renderGyldigSteg(MKV.Koder.sakstyper.TRYGDEAVTALE, { gyldigTrygdeavtaleSteg: true });

      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Bekreft og fortsett" })).toBeEnabled();
      });
    });
  });

  describe("oppdaterStatus", () => {
    it("kaller oppdaterStatus med steg-gyldighet", async () => {
      const oppdaterStatus = vi.fn();
      renderComponent({}, { oppdaterStatus });

      await waitFor(() => {
        expect(oppdaterStatus).toHaveBeenCalled();
      });
    });
  });

  describe("API-kall ved ulike tilstander", () => {
    it("kaller hentBeregnetTrygdeavgift selv når redigerbart er false", async () => {
      renderComponent({ redigerbart: false });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalledWith(1);
      });
    });

    it("henter opprinnelig trygdeavgiftsgrunnlag ved MANGLENDE_INNBETALING_TRYGDEAVGIFT når skatteforholdsperioder er tom", async () => {
      renderComponent({
        behandlingstype: MKV.Koder.behandlinger.behandlingstyper.MANGLENDE_INNBETALING_TRYGDEAVGIFT,
      });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentOpprinneligTrygdeavgiftsgrunnlag).toHaveBeenCalled();
      });
    });
  });

  describe("tidligere perioder toggle", () => {
    it("skjuler skatteforhold og inntektskilder når toggle er på og alle perioder er fra tidligere år", async () => {
      vi.mocked(useFeatureToggle).mockImplementation(
        (toggle) => toggle === MELOSYS_FAKTURERINGSKOMPONENTEN_IKKE_TIDLIGERE_PERIODER,
      );

      renderComponent({
        lovvalgsperioder: [createMockLovvalgsperiode({ fomDato: "2020-01-01", tomDato: "2020-12-31" })],
      });

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });

      expect(screen.queryByText("Oppgi informasjon om brukers skatteforhold")).not.toBeInTheDocument();
      expect(screen.queryByTestId("skatteforholdsperioder")).not.toBeInTheDocument();
    });
  });

  describe("info-meldinger", () => {
    it("viser åpen sluttdato-melding med lovvalgsperiode-tekst", async () => {
      renderComponent({
        lovvalgsperioder: [createMockLovvalgsperiode({ tomDato: undefined })],
      });

      expect(screen.getByText(/Trygdeavgift kan ikke beregnes for lovvalgsperiode uten sluttdato/)).toBeInTheDocument();
      expect(screen.getByText(/må du angi sluttdato på lovvalgsperiode/)).toBeInTheDocument();
      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
    });
  });

  describe("25%-regel og minstebeløp — dataflyt til TrygdeavgiftsperioderTabell", () => {
    const mockPerioderMedBeregningsregel = (perioder: any[]) => {
      vi.mocked(Api.Trygdeavgift.hentBeregnetTrygdeavgift).mockResolvedValue(
        createMockBeregnetTrygdeavgift({
          trygdeavgiftsperioder: perioder,
          trygdeavgiftsgrunnlag: {
            skatteforholdsperioder: [
              { fomDato: "2024-01-01", tomDato: "2024-12-31", skatteplikttype: "IKKE_SKATTEPLIKTIG" },
            ],
            inntektskilder: [
              {
                type: "ARBEIDSINNTEKT",
                arbeidsgiversavgiftBetales: false,
                avgiftspliktigInntekt: 9000,
                fomDato: "2024-01-01",
                tomDato: "2024-12-31",
                erMaanedsbelop: true,
              },
            ],
          },
        }) as any,
      );
      vi.mocked(Api.Trygdeavgift.beregnTrygdeavgiftsperioder).mockResolvedValue(
        createMockBeregnetTrygdeavgift({ trygdeavgiftsperioder: perioder }) as any,
      );
    };

    const hentTabellPerioder = (): any[] | undefined => {
      const calls = vi.mocked(TrygdeavgiftsperioderTabell).mock.calls;
      const sisteKall = calls[calls.length - 1];
      return sisteKall?.[0]?.perioder;
    };

    it("sender perioder med beregningsregel TJUEFEM_PROSENT_REGEL til tabellen (AC2)", async () => {
      mockPerioderMedBeregningsregel([
        {
          fom: "2024-01-01",
          tom: "2024-12-31",
          avgiftssats: null,
          avgiftPerMd: 3448,
          beregningsregel: "TJUEFEM_PROSENT_REGEL",
        },
      ]);

      renderComponent();

      await waitFor(() => {
        const perioder = hentTabellPerioder();
        expect(perioder).toBeDefined();
        expect(perioder![0].beregningsregel).toBe("TJUEFEM_PROSENT_REGEL");
      });
    });

    it("sender perioder med beregningsregel MINSTEBELØP til tabellen (AC1)", async () => {
      mockPerioderMedBeregningsregel([
        { fom: "2024-01-01", tom: "2024-12-31", avgiftssats: null, avgiftPerMd: 0, beregningsregel: "MINSTEBELØP" },
      ]);

      renderComponent();

      await waitFor(() => {
        const perioder = hentTabellPerioder();
        expect(perioder).toBeDefined();
        expect(perioder![0].beregningsregel).toBe("MINSTEBELØP");
      });
    });

    it("viser 'Foreløpig beregnet trygdeavgift'-seksjonen når alle perioder er MINSTEBELØP med 0 i avgift", async () => {
      mockPerioderMedBeregningsregel([
        { fom: "2024-01-01", tom: "2024-12-31", avgiftssats: null, avgiftPerMd: 0, beregningsregel: "MINSTEBELØP" },
      ]);

      renderComponent();

      await waitFor(() => {
        expect(screen.getByRole("heading", { name: /Foreløpig beregnet trygdeavgift/ })).toBeInTheDocument();
      });
    });

    it("skjuler 'Foreløpig beregnet trygdeavgift'-seksjonen når alle ordinære perioder har 0 i avgift", async () => {
      mockPerioderMedBeregningsregel([
        { fom: "2024-01-01", tom: "2024-12-31", avgiftssats: 0, avgiftPerMd: 0, beregningsregel: "ORDINÆR" },
      ]);

      renderComponent();

      await waitFor(() => {
        expect(Api.Trygdeavgift.hentBeregnetTrygdeavgift).toHaveBeenCalled();
      });
      expect(screen.queryByRole("heading", { name: /Foreløpig beregnet trygdeavgift/ })).not.toBeInTheDocument();
    });

    it("sender perioder med harSammenslåtteInntektskilder til tabellen (AC4)", async () => {
      mockPerioderMedBeregningsregel([
        {
          fom: "2024-01-01",
          tom: "2024-12-31",
          avgiftssats: null,
          avgiftPerMd: 3448,
          beregningsregel: "TJUEFEM_PROSENT_REGEL",
          harSammenslåtteInntektskilder: true,
        },
      ]);

      renderComponent();

      await waitFor(() => {
        const perioder = hentTabellPerioder();
        expect(perioder).toBeDefined();
        expect(perioder![0].harSammenslåtteInntektskilder).toBe(true);
      });
    });

    it("sender perioder med avgiftsdel til tabellen (AC3)", async () => {
      mockPerioderMedBeregningsregel([
        {
          fom: "2024-01-01",
          tom: "2024-12-31",
          avgiftssats: null,
          avgiftPerMd: 2924,
          beregningsregel: "TJUEFEM_PROSENT_REGEL",
          avgiftsdel: "PENSJON",
        },
        {
          fom: "2024-04-08",
          tom: "2024-12-31",
          avgiftssats: 9.1,
          avgiftPerMd: 1820,
          beregningsregel: "ORDINÆR",
          avgiftsdel: "HELSE",
        },
      ]);

      renderComponent();

      await waitFor(() => {
        const perioder = hentTabellPerioder();
        expect(perioder).toBeDefined();
        expect(perioder!.length).toBe(2);
        expect(perioder![0].avgiftsdel).toBe("PENSJON");
        expect(perioder![1].avgiftsdel).toBe("HELSE");
      });
    });

    it("sender ikke erEøsPensjonist til tabellen for lovvalgsperiode", async () => {
      mockPerioderMedBeregningsregel([{ fom: "2024-01-01", tom: "2024-12-31", avgiftssats: 5.1, avgiftPerMd: 10200 }]);

      renderComponent();

      await waitFor(() => {
        const calls = vi.mocked(TrygdeavgiftsperioderTabell).mock.calls;
        const sisteKall = calls[calls.length - 1];
        expect(sisteKall?.[0]?.erEøsPensjonist).toBeFalsy();
      });
    });
  });
});
