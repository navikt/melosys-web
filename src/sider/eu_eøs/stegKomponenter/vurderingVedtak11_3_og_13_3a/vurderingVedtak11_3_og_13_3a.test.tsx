import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../melosyskodeverk";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { STATUS } from "../../../../services";
import { kontrollOperations } from "../../../../ducks/kontroll";
import { lovvalgsperioderOperations } from "../../../../ducks/lovvalgsperioder";
import { vedtakOperations } from "../../../../ducks/vedtak";
import * as Api from "../../../../services/api";

import { VurderingVedtak11_3_og_13_3a } from "./vurderingVedtak11_3_og_13_3a";

vi.mock("../../../../ducks/kontroll", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    kontrollOperations: {
      ...actual.kontrollOperations,
      kontrollerFerdigbehandling: vi.fn(() => () => Promise.resolve()),
    },
  };
});

vi.mock("../../../../ducks/lovvalgsperioder", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    lovvalgsperioderOperations: {
      ...actual.lovvalgsperioderOperations,
      opprettLovvalgsperiode: vi.fn(() => () => Promise.resolve()),
    },
  };
});

vi.mock("../../../../ducks/vedtak", async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    vedtakOperations: {
      ...actual.vedtakOperations,
      fatt: vi.fn(() => () => Promise.resolve({})),
    },
  };
});

const dokumentlisteSpy = vi.fn();
vi.mock("../../../../felleskomponenter/dokumentliste", () => ({
  default: (props: any) => {
    dokumentlisteSpy(props);
    return null;
  },
}));

vi.mock("../../../../felleskomponenter/htmlEditor", () => ({
  default: ({ name, value, onChange, disabled }: any) => (
    <textarea
      data-testid={`html-editor-${name}`}
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

const ART11_3A = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A;

const lagState = (behandlingsresultatOverrides: Record<string, unknown> = {}) =>
  ({
    behandlinger: {
      status: STATUS.OK,
      data: {
        behandlingID: 42,
        oppsummering: {
          behandlingstema: { kode: MKV.Koder.behandlinger.behandlingstema.ARBEID_KUN_NORGE },
          behandlingstype: { kode: MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG },
          behandlingsresultattype: { kode: MKV.Koder.behandlinger.behandlingsresultattyper.FASTSATT_LOVVALGSLAND },
        },
      },
    },
    behandlingsresultat: { status: STATUS.OK, data: { begrunnelseKoder: [], ...behandlingsresultatOverrides } },
    mottatteOpplysninger: { status: STATUS.OK, data: { periode: { fom: "2027-01-01", tom: "2027-12-31" } } },
    lovvalgsperioder: {
      status: STATUS.OK,
      data: [{ fomDato: "2027-01-01", tomDato: "2027-06-30", lovvalgsbestemmelse: ART11_3A }],
    },
  }) as any;

describe("VurderingVedtak11_3_og_13_3a uten periode", () => {
  let props: any;

  beforeEach(() => {
    vi.clearAllMocks();
    props = {
      redigerbart: true,
      tilbake: vi.fn(),
      pdfDokumenter: [],
      harFeilmeldinger: false,
      validerMottatteOpplysninger: vi.fn().mockResolvedValue(undefined),
      visPeriode: false,
    };
  });

  it("viser ikke bestemmelse og lovvalgsperiode når de velges i periodesteget", () => {
    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

    expect(screen.queryByText("Velg en lovvalgsbestemmelse")).not.toBeInTheDocument();
    expect(screen.queryByText("Lovvalgsperiode")).not.toBeInTheDocument();
    expect(screen.queryByText("Lovvalget innvilges for en kortere periode")).not.toBeInTheDocument();
  });

  it("kontrollerer uten å lagre lovvalgsperiode og fatter vedtak", async () => {
    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

    await waitFor(() =>
      expect(kontrollOperations.kontrollerFerdigbehandling).toHaveBeenCalledWith(
        expect.objectContaining({ behandlingID: 42, vedtakstype: MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK }),
      ),
    );
    expect(lovvalgsperioderOperations.opprettLovvalgsperiode).not.toHaveBeenCalled();

    await userEvent.type(screen.getByTestId("html-editor-begrunnelseFritekst"), "Begrunnelse");
    const fattKnapp = screen.getByRole("button", { name: "Fatt vedtak" });
    await waitFor(() => expect(fattKnapp).toBeEnabled());
    await userEvent.click(fattKnapp);

    await waitFor(() =>
      expect(vedtakOperations.fatt).toHaveBeenCalledWith(
        42,
        expect.objectContaining({
          innledningFritekst: null,
          begrunnelseFritekst: "Begrunnelse",
          kopiTilArbeidsgiver: false,
        }),
      ),
    );
  });

  it("viser fritekst til innledning og begrunnelse og sender lagrede verdier til forhåndsvisning og vedtak", async () => {
    const innledning = '<div class="ql-fritekst"><p>Innledningstekst</p></div>';
    const begrunnelse = '<div class="ql-fritekst"><p>Begrunnelsestekst</p></div>';
    props.pdfDokumenter = [
      {
        dokumentData: {
          produserbardokument: MKV.Koder.brev.produserbaredokumenter.INNVILGELSE_EFTA_STORBRITANNIA,
          mottaker: MKV.Koder.mottakerroller.BRUKER,
        },
      },
    ];

    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, {
      preloadedState: lagState({ innledningFritekst: innledning, begrunnelseFritekst: begrunnelse }),
    });

    expect(screen.getByText("Fritekst til innledning")).toBeInTheDocument();
    expect(screen.getByText("Fritekst til begrunnelse")).toBeInTheDocument();

    const fattKnapp = screen.getByRole("button", { name: "Fatt vedtak" });
    await waitFor(() => expect(fattKnapp).toBeEnabled());

    expect(dokumentlisteSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        dokumenter: [
          expect.objectContaining({
            dokumentData: expect.objectContaining({
              innledningFritekst: innledning,
              begrunnelseFritekst: begrunnelse,
            }),
          }),
        ],
      }),
    );

    await userEvent.click(fattKnapp);

    await waitFor(() =>
      expect(vedtakOperations.fatt).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ innledningFritekst: innledning, begrunnelseFritekst: begrunnelse }),
      ),
    );
  });

  it("debouncer auto-lagring ved redigering og tømming, og kansellerer ventende lagring ved fattVedtak", async () => {
    const oppdaterFriteksterSpy = vi
      .spyOn(Api.Behandlinger.resultat, "oppdaterFritekster")
      .mockResolvedValue({} as any);

    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

    const innledningFelt = screen.getByTestId("html-editor-innledningFritekst");
    await userEvent.type(innledningFelt, "Hei");

    expect(oppdaterFriteksterSpy).not.toHaveBeenCalled();

    await waitFor(() => expect(oppdaterFriteksterSpy).toHaveBeenCalledTimes(1), { timeout: 2500 });
    expect(oppdaterFriteksterSpy).toHaveBeenCalledWith(42, {
      innledningFritekst: "Hei",
      begrunnelseFritekst: "",
    });
    expect(kontrollOperations.kontrollerFerdigbehandling).toHaveBeenCalledTimes(1);

    oppdaterFriteksterSpy.mockClear();
    await userEvent.clear(innledningFelt);

    await waitFor(
      () =>
        expect(oppdaterFriteksterSpy).toHaveBeenCalledWith(42, {
          innledningFritekst: "",
          begrunnelseFritekst: "",
        }),
      { timeout: 2500 },
    );

    oppdaterFriteksterSpy.mockClear();
    await userEvent.type(innledningFelt, "Siste");
    const fattKnapp = screen.getByRole("button", { name: "Fatt vedtak" });
    await waitFor(() => expect(fattKnapp).toBeEnabled());
    await userEvent.click(fattKnapp);

    await waitFor(() => expect(vedtakOperations.fatt).toHaveBeenCalled());
    expect(oppdaterFriteksterSpy).not.toHaveBeenCalled();

    oppdaterFriteksterSpy.mockRestore();
  });
});
