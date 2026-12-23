import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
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
    mottatteOpplysninger: { status: STATUS.OK, data: { data: { periode: { fom: "2027-01-01", tom: "2027-12-31" } } } },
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
      aktivtSteg: true,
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

  it("viser ikke fritekst om trygdeavgift når saken ikke har trygdeavgiftssteg", () => {
    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

    expect(screen.queryByText("Fritekst til avsnitt om trygdeavgift")).not.toBeInTheDocument();
  });

  it("sender fritekst om trygdeavgift til forhåndsvisning og vedtak", async () => {
    const lagret = "<p>Om trygdeavgift</p>";
    props.visTrygdeavgiftFritekst = true;
    props.pdfDokumenter = [
      {
        dokumentData: {
          produserbardokument: MKV.Koder.brev.produserbaredokumenter.INNVILGELSE_EFTA_STORBRITANNIA,
          mottaker: MKV.Koder.mottakerroller.BRUKER,
        },
      },
    ];

    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, {
      preloadedState: lagState({ trygdeavgiftFritekst: lagret }),
    });

    expect(screen.getByText("Fritekst til avsnitt om trygdeavgift")).toBeInTheDocument();
    const editor = screen.getByTestId("html-editor-trygdeavgiftFritekst");
    expect(editor).toHaveValue(lagret);
    fireEvent.change(editor, { target: { value: "<p>Endret</p>" } });

    const fattKnapp = screen.getByRole("button", { name: "Fatt vedtak" });
    await waitFor(() => expect(fattKnapp).toBeEnabled());
    expect(dokumentlisteSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        dokumenter: [
          expect.objectContaining({
            dokumentData: expect.objectContaining({ trygdeavgiftFritekst: "<p>Endret</p>" }),
          }),
        ],
      }),
    );

    await userEvent.click(fattKnapp);

    await waitFor(() =>
      expect(vedtakOperations.fatt).toHaveBeenCalledWith(
        42,
        expect.objectContaining({ trygdeavgiftFritekst: "<p>Endret</p>" }),
      ),
    );
  });

  describe("autolagring av fritekst", () => {
    const skrivInnledning = (tekst: string) =>
      userEvent.type(screen.getByTestId("html-editor-innledningFritekst"), tekst);

    beforeEach(() => {
      vi.spyOn(Api.Behandlinger.resultat, "oppdaterFritekster").mockResolvedValue({} as any);
    });

    it("lagrer én gang etter at saksbehandler har sluttet å skrive, uten ny kontroll", async () => {
      renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

      await skrivInnledning("Hei");
      expect(Api.Behandlinger.resultat.oppdaterFritekster).not.toHaveBeenCalled();

      await waitFor(() => expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledTimes(1), {
        timeout: 2500,
      });
      expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledWith(42, {
        innledningFritekst: "Hei",
        begrunnelseFritekst: "",
        trygdeavgiftFritekst: "",
      });
      expect(kontrollOperations.kontrollerFerdigbehandling).toHaveBeenCalledTimes(1);
    });

    it("lagrer når feltet tømmes", async () => {
      renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, {
        preloadedState: lagState({ innledningFritekst: "Lagret" }),
      });

      await userEvent.clear(screen.getByTestId("html-editor-innledningFritekst"));

      await waitFor(
        () =>
          expect(Api.Behandlinger.resultat.oppdaterFritekster).toHaveBeenCalledWith(42, {
            innledningFritekst: "",
            begrunnelseFritekst: "",
            trygdeavgiftFritekst: "",
          }),
        { timeout: 2500 },
      );
    });

    it("lagrer ikke når steget ikke er åpnet", async () => {
      renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} aktivtSteg={false} />, {
        preloadedState: lagState(),
      });

      await skrivInnledning("Hei");

      await new Promise((resolve) => setTimeout(resolve, 1100));
      expect(Api.Behandlinger.resultat.oppdaterFritekster).not.toHaveBeenCalled();
    });

    it("lagrer ikke tekst over maksgrensen", async () => {
      renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

      fireEvent.change(screen.getByTestId("html-editor-innledningFritekst"), { target: { value: "å".repeat(2001) } });

      await new Promise((resolve) => setTimeout(resolve, 1100));
      expect(Api.Behandlinger.resultat.oppdaterFritekster).not.toHaveBeenCalled();
    });

    it("avbryter ventende lagring når vedtaket fattes", async () => {
      renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });

      await skrivInnledning("Siste");
      const fattKnapp = screen.getByRole("button", { name: "Fatt vedtak" });
      await waitFor(() => expect(fattKnapp).toBeEnabled());
      await userEvent.click(fattKnapp);

      await waitFor(() => expect(vedtakOperations.fatt).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 1100));
      expect(Api.Behandlinger.resultat.oppdaterFritekster).not.toHaveBeenCalled();
    });
  });
});

describe("VurderingVedtak11_3_og_13_3a med periode", () => {
  const props: any = {
    redigerbart: true,
    aktivtSteg: true,
    tilbake: vi.fn(),
    pdfDokumenter: [],
    harFeilmeldinger: false,
    validerMottatteOpplysninger: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lagrer ikke lovvalgsperioden mens datoen er ugyldig", async () => {
    renderWithProviders(<VurderingVedtak11_3_og_13_3a {...props} />, { preloadedState: lagState() });
    await waitFor(() => expect(lovvalgsperioderOperations.opprettLovvalgsperiode).toHaveBeenCalledTimes(1));

    const startdato = screen.getByLabelText("Startdato");
    await userEvent.type(startdato, "{Backspace}");
    expect(startdato).toHaveValue("01.01.202");
    expect(screen.getByRole("button", { name: "Fatt vedtak" })).toBeDisabled();
    expect(lovvalgsperioderOperations.opprettLovvalgsperiode).toHaveBeenCalledTimes(1);

    await userEvent.type(startdato, "7");
    await waitFor(() => expect(lovvalgsperioderOperations.opprettLovvalgsperiode).toHaveBeenCalledTimes(2));
    expect(lovvalgsperioderOperations.opprettLovvalgsperiode).toHaveBeenLastCalledWith(
      42,
      expect.objectContaining({ fomDato: "2027-01-01", tomDato: "2027-06-30" }),
    );
  });
});
