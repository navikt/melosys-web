import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import * as KV from "../../../../kodeverk";
import { VurderingVideresend } from "./vurderingVideresend";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { createTestStore } from "../../../../ducks/test-utils/createTestStore";
import { RESET } from "../../../../ducks/feiletRespons/types";

const initialReduxState = {
  behandlinger: {
    data: {
      behandlingID: 4,
    },
  },
  avklartefakta: {
    data: [
      {
        referanse: KV.Koder.avklartefaktaKoder.BOSTEDSLAND,
        fakta: ["SE"],
      },
    ],
  },
  dokumenter: {
    data: {
      dokumentOversikt: [],
    },
  },
};

const FORSAKRINGSKASSAN = { id: "SE:123", navn: "Försäkringskassan", landkode: "SE" };
const SKATTEVERKET = { id: "SE:456", navn: "Skatteverket", landkode: "SE" };

const mockMottakerinstitusjoner = (institusjoner: object[]) => {
  global.fetch = vi.fn((url: string) => {
    const response = {
      ok: true,
      status: 200,
      json: () => Promise.resolve(url.includes("/mottakerinstitusjoner/") ? institusjoner : {}),
      clone: () => response,
    };
    return Promise.resolve(response);
  }) as any;
};

describe("Vurderingvideresend", () => {
  let props: any;

  const renderSkjema = (overstyr: object = {}) =>
    renderWithProviders(<VurderingVideresend {...props} {...overstyr} />, { preloadedState: initialReduxState });

  const videresendKnapp = () => screen.getByRole("button", { name: /Videresend søknad/i });
  const institusjonVelger = () => screen.findByRole("combobox", { name: /Velg utenlandsk institusjon/ });

  beforeEach(() => {
    mockMottakerinstitusjoner([FORSAKRINGSKASSAN]);

    props = {
      redigerbart: true,
      videresendSoknad: vi.fn().mockResolvedValue(undefined),
      tilbake: vi.fn(),
    };
  });

  it("viser fritekst til orienteringsbrev", () => {
    renderSkjema();
    expect(screen.getByRole("textbox", { name: "Fritekst til orienteringsbrev" })).toBeInTheDocument();
  });

  it("viser ytterligere informasjon tekstfelt", () => {
    renderSkjema();
    expect(screen.getByRole("textbox", { name: /Ytterligere informasjon/ })).toBeInTheDocument();
  });

  it("viser en dokumentliste med forventet innhold", () => {
    renderSkjema();
    expect(screen.getByText("SED A008")).toBeInTheDocument();
  });

  it("viser ikke dokumentliste dersom ikke redigerbart", () => {
    renderSkjema({ redigerbart: false });
    expect(screen.queryByText("SED A008")).not.toBeInTheDocument();
  });

  it("nullstiller feilet respons ved mount og når vedleggvelger åpnes", async () => {
    const store = createTestStore(initialReduxState as any);
    const dispatch = vi.spyOn(store, "dispatch");
    renderWithProviders(<VurderingVideresend {...props} />, { store });

    expect(dispatch).toHaveBeenCalledWith({ type: RESET });
    dispatch.mockClear();

    await userEvent.click(document.querySelector(".vedleggvelger") as HTMLElement);

    expect(dispatch).toHaveBeenCalledWith({ type: RESET });
  });

  describe("videresending", () => {
    it("sender fritekstene, automatisk valgt institusjon og a008Formaal", async () => {
      const user = userEvent.setup();
      renderSkjema();

      await waitFor(async () => expect(await institusjonVelger()).toHaveValue(FORSAKRINGSKASSAN.id));
      await user.type(screen.getByRole("textbox", { name: "Fritekst til orienteringsbrev" }), "Orienteringstekst");
      await user.type(screen.getByRole("textbox", { name: /Ytterligere informasjon/ }), "Tilleggsinformasjon");
      await user.click(videresendKnapp());

      await waitFor(() =>
        expect(props.videresendSoknad).toHaveBeenCalledWith(
          FORSAKRINGSKASSAN.id,
          "Orienteringstekst",
          "Tilleggsinformasjon",
          "arbeid_flere_land",
          [],
        ),
      );
    });

    it("krever at institusjon velges når landet har flere", async () => {
      mockMottakerinstitusjoner([FORSAKRINGSKASSAN, SKATTEVERKET]);
      const user = userEvent.setup();
      renderSkjema();

      const velger = await institusjonVelger();
      expect(velger).toHaveValue("");
      await waitFor(() => expect(videresendKnapp()).toBeDisabled());

      await user.selectOptions(velger, SKATTEVERKET.id);
      await waitFor(() => expect(videresendKnapp()).toBeEnabled());
      await user.click(videresendKnapp());

      await waitFor(() =>
        expect(props.videresendSoknad).toHaveBeenCalledWith(SKATTEVERKET.id, "", "", "arbeid_flere_land", []),
      );
    });

    it("viser loader og deaktiverer knappen til institusjonene er hentet", async () => {
      let svar: (institusjoner: object[]) => void = () => {};
      global.fetch = vi.fn((url: string) => {
        const json = url.includes("/mottakerinstitusjoner/")
          ? () => new Promise((resolve) => (svar = resolve))
          : () => Promise.resolve({});
        const response = { ok: true, status: 200, json, clone: () => response };
        return Promise.resolve(response);
      }) as any;
      renderSkjema();

      expect(await screen.findByTitle("Henter mottakerinstitusjoner")).toBeInTheDocument();
      expect(videresendKnapp()).toBeDisabled();

      svar([FORSAKRINGSKASSAN]);

      expect(await institusjonVelger()).toHaveValue(FORSAKRINGSKASSAN.id);
      expect(screen.queryByTitle("Henter mottakerinstitusjoner")).not.toBeInTheDocument();
      await waitFor(() => expect(videresendKnapp()).toBeEnabled());
    });

    it("viser ikke institusjonsvelger og krever ikke institusjon når landet ikke har noen", async () => {
      mockMottakerinstitusjoner([]);
      const user = userEvent.setup();
      renderSkjema();

      await waitFor(() => expect(videresendKnapp()).toBeEnabled());
      expect(screen.queryByRole("combobox", { name: /Velg utenlandsk institusjon/ })).not.toBeInTheDocument();
      await user.click(videresendKnapp());

      await waitFor(() => expect(props.videresendSoknad).toHaveBeenCalledWith("", "", "", "arbeid_flere_land", []));
    });
  });

  describe("validering av tekstfeltene", () => {
    it("har videresend-knappen aktiv når begge tekstfeltene er innenfor grensene", async () => {
      renderSkjema();

      await waitFor(() => expect(videresendKnapp()).toBeEnabled());
    });

    it("deaktiverer videresend-knappen når ytterligere informasjon er over 500 tegn", async () => {
      renderSkjema();

      fireEvent.change(screen.getByRole("textbox", { name: /Ytterligere informasjon/ }), {
        target: { value: "a".repeat(501) },
      });

      await waitFor(() => expect(videresendKnapp()).toBeDisabled());
    });

    it("deaktiverer videresend-knappen når fritekst til orienteringsbrev er over 4000 tegn", async () => {
      renderSkjema();

      fireEvent.change(screen.getByRole("textbox", { name: "Fritekst til orienteringsbrev" }), {
        target: { value: "a".repeat(4001) },
      });

      await waitFor(() => expect(videresendKnapp()).toBeDisabled());
    });

    it("viser feilmelding for ytterligere informasjon først når feltet mister fokus", async () => {
      renderSkjema();
      const felt = screen.getByRole("textbox", { name: /Ytterligere informasjon/ });

      fireEvent.focus(felt);
      fireEvent.change(felt, { target: { value: "a".repeat(501) } });

      await waitFor(() => expect(videresendKnapp()).toBeDisabled());
      expect(screen.queryByText("Du kan ikke skrive mer enn 500 tegn")).not.toBeInTheDocument();

      fireEvent.blur(felt);

      expect(await screen.findByText("Du kan ikke skrive mer enn 500 tegn")).toBeInTheDocument();
    });

    it("viser feilmelding for fritekst til orienteringsbrev først når feltet mister fokus", async () => {
      renderSkjema();
      const felt = screen.getByRole("textbox", { name: "Fritekst til orienteringsbrev" });

      fireEvent.focus(felt);
      fireEvent.change(felt, { target: { value: "a".repeat(4001) } });

      await waitFor(() => expect(videresendKnapp()).toBeDisabled());
      expect(screen.queryByText("Du kan ikke skrive mer enn 4000 tegn")).not.toBeInTheDocument();

      fireEvent.blur(felt);

      expect(await screen.findByText("Du kan ikke skrive mer enn 4000 tegn")).toBeInTheDocument();
    });
  });
});
