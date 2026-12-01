import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../../melosyskodeverk";
import VurderingArtikkel13_x_vedtak from "./vurderingArtikkel13_x_vedtak";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";

const lagState = (behandlingstype: string) => ({
  behandlinger: {
    data: {
      behandlingID: 4,
      redigerbart: true,
      oppsummering: { behandlingstype: { kode: behandlingstype } },
    },
  },
  behandlingsresultat: { data: { begrunnelseKoder: [] } },
  mottatteOpplysninger: { data: { data: { periode: { fom: "2027-01-01", tom: "2027-12-31" } } } },
  lovvalgsperioder: { data: [{ fomDato: "2027-01-01", tomDato: "2027-12-31" }] },
});

const fattKall = () =>
  vi
    .mocked(global.fetch)
    .mock.calls.filter(([url]) => String(url).endsWith("/fatt"))
    .map(([, init]) => JSON.parse(String(init?.body)));

describe("VurderingArtikkel13_x_vedtak", () => {
  let props: any;

  const renderSkjema = (behandlingstype = MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG) =>
    renderWithProviders(<VurderingArtikkel13_x_vedtak {...props} />, { preloadedState: lagState(behandlingstype) });
  const fattVedtakKnapp = () => screen.getByRole("button", { name: "Fatt vedtak" });

  beforeEach(() => {
    global.fetch = vi.fn(() => {
      const response = { ok: true, status: 204, json: () => Promise.resolve({}), clone: () => response };
      return Promise.resolve(response);
    }) as any;

    props = {
      tilstand: { overskrift: "Omfattet av norsk lovgivning etter artikkel 13 nr. 3" },
      harFeilmeldinger: false,
      tilbake: vi.fn(),
      kontrollerFerdigbehandling: vi.fn().mockResolvedValue(undefined),
      validerMottatteOpplysninger: vi.fn().mockResolvedValue(undefined),
    };
  });

  it("fatter vedtak med fritekst", async () => {
    const user = userEvent.setup();
    renderSkjema();

    await user.type(screen.getByRole("textbox", { name: "Fritekst til begrunnelse" }), "Begrunnelse");
    await waitFor(() => expect(fattVedtakKnapp()).toBeEnabled());
    await user.click(fattVedtakKnapp());

    await waitFor(() =>
      expect(fattKall()).toEqual([
        {
          behandlingsresultatTypeKode: "FORELOEPIG_FASTSATT_LOVVALGSLAND",
          fritekst: "Begrunnelse",
          fritekstSed: null,
          mottakerinstitusjoner: [],
          vedtakstype: "FØRSTEGANGSVEDTAK",
        },
      ]),
    );
  });

  it("krever grunn for nytt vedtak ved ny vurdering", async () => {
    const user = userEvent.setup();
    renderSkjema(MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING);

    await waitFor(() => expect(fattVedtakKnapp()).toBeDisabled());
    await user.selectOptions(
      screen.getByRole("combobox", { name: /Oppgi grunn for nytt vedtak/ }),
      MKV.Koder.begrunnelser.nyvurderingbakgrunner.NYE_OPPLYSNINGER,
    );
    await waitFor(() => expect(fattVedtakKnapp()).toBeEnabled());
  });
});
