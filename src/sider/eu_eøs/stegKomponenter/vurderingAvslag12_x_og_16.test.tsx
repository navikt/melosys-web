import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MKV from "../../../melosyskodeverk";
import VurderingAvslag12_x_og_16 from "./vurderingAvslag12_x_og_16";
import { renderWithProviders } from "../../../ducks/test-utils/renderWithProviders";

const lagState = (behandlingstype: string) => ({
  behandlinger: {
    data: {
      behandlingID: 4,
      oppsummering: {
        behandlingstype: { kode: behandlingstype },
        behandlingstema: { kode: MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER },
      },
    },
  },
  fagsaker: { data: { sakstype: { kode: MKV.Koder.sakstyper.EU_EOS } } },
  behandlingsresultat: { data: { begrunnelseKoder: [] } },
});

const fattKall = () =>
  vi
    .mocked(global.fetch)
    .mock.calls.filter(([url]) => String(url).endsWith("/fatt"))
    .map(([, init]) => JSON.parse(String(init?.body)));

describe("VurderingAvslag12_x_og_16", () => {
  let props: any;

  const renderSkjema = (behandlingstype = MKV.Koder.behandlinger.behandlingstyper.FØRSTEGANG) =>
    renderWithProviders(<VurderingAvslag12_x_og_16 {...props} />, { preloadedState: lagState(behandlingstype) });
  const fattVedtakKnapp = () => screen.getByRole("button", { name: "Fatt vedtak" });

  beforeEach(() => {
    global.fetch = vi.fn(() => {
      const response = { ok: true, status: 204, json: () => Promise.resolve({}), clone: () => response };
      return Promise.resolve(response);
    }) as any;

    props = {
      redigerbart: true,
      harFeilmeldinger: false,
      tilbake: vi.fn(),
      validerMottatteOpplysninger: vi.fn().mockResolvedValue(undefined),
    };
  });

  it("fatter vedtak med fritekst og orienteringsbrev til arbeidsgiver", async () => {
    const user = userEvent.setup();
    renderSkjema();

    await user.type(screen.getByRole("textbox", { name: "Fritekst til begrunnelse" }), "Begrunnelse");
    await user.click(screen.getByRole("checkbox", { name: "Send orienteringsbrev til arbeidsgiver/virksomhet" }));
    await waitFor(() => expect(fattVedtakKnapp()).toBeEnabled());
    await user.click(fattVedtakKnapp());

    await waitFor(() =>
      expect(fattKall()).toEqual([
        {
          behandlingsresultatTypeKode: "AVSLAG_SØKNAD",
          fritekst: "Begrunnelse",
          fritekstSed: null,
          kopiTilArbeidsgiver: true,
          mottakerinstitusjoner: null,
          vedtakstype: "FØRSTEGANGSVEDTAK",
        },
      ]),
    );
    expect(props.validerMottatteOpplysninger).toHaveBeenCalled();
  });

  it("kan ikke fatte vedtak når fritekst er over 4000 tegn", async () => {
    renderSkjema();
    const fritekst = screen.getByRole("textbox", { name: "Fritekst til begrunnelse" });

    fireEvent.change(fritekst, { target: { value: "a".repeat(4001) } });
    expect(await screen.findByText("Du kan ikke skrive mer enn 4000 tegn")).toBeInTheDocument();
    expect(fattVedtakKnapp()).toBeDisabled();

    fireEvent.change(fritekst, { target: { value: "a".repeat(4000) } });
    await waitFor(() => expect(fattVedtakKnapp()).toBeEnabled());
  });

  it("ny vurdering krever grunn for nytt vedtak og skjuler orienteringsbrev", async () => {
    const user = userEvent.setup();
    renderSkjema(MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING);

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(fattVedtakKnapp()).toBeDisabled();

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Oppgi grunn for nytt vedtak/ }),
      "Det er mottatt nye opplysninger i saken",
    );
    await waitFor(() => expect(fattVedtakKnapp()).toBeEnabled());
    await user.click(fattVedtakKnapp());

    await waitFor(() =>
      expect(fattKall()).toEqual([
        // Behandlingsresultatet til en ny vurdering har ingen vedtakstype, så det sendes FØRSTEGANGSVEDTAK som før
        expect.objectContaining({ vedtakstype: "FØRSTEGANGSVEDTAK", nyVurderingBakgrunn: "NYE_OPPLYSNINGER" }),
      ]),
    );
  });
});
