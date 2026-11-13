import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn } from "react-hook-form";

import OpprettSak from "./opprettSak";
import MKV from "../../melosyskodeverk";
import { renderWithProviders } from "../../ducks/test-utils/renderWithProviders";

vi.mock("../../services/modules/lovligekombinasjoner", async () => {
  const actual = await vi.importActual("../../services/modules/lovligekombinasjoner");
  return {
    ...actual,
    hentSakstyper: () =>
      Promise.resolve([
        { kode: "EU_EOS", term: "EU/EØS-land" },
        { kode: "TRYGDEAVTALE", term: "Avtaleland" },
      ]),
    hentSakstemaer: () =>
      Promise.resolve([
        { kode: "MEDLEMSKAP_LOVVALG", term: "Medlemskap og lovvalg" },
        { kode: "UNNTAK", term: "Unntak" },
      ]),
    hentBehandlingstemaer: () =>
      Promise.resolve([
        { kode: "YRKESAKTIV", term: "Yrkesaktiv" },
        { kode: "ANMODNING_OM_UNNTAK_HOVEDREGEL", term: "Anmodning om unntak" },
      ]),
    hentBehandlingstyperForNySak: () =>
      Promise.resolve([
        { kode: "FØRSTEGANG", term: "Førstegangsbehandling" },
        { kode: "HENVENDELSE", term: "Henvendelse" },
      ]),
  };
});

const { BRUKER } = MKV.Koder.aktoersroller;
const { EU_EOS, TRYGDEAVTALE } = MKV.Koder.sakstyper;
const { MEDLEMSKAP_LOVVALG } = MKV.Koder.sakstemaer;
const { FØRSTEGANG } = MKV.Koder.behandlinger.behandlingstyper;
const { UTSENDT_ARBEIDSTAKER, UTSENDT_SELVSTENDIG, ARBEID_FLERE_LAND, ARBEID_NORGE_BOSATT_ANNET_LAND, YRKESAKTIV } =
  MKV.Koder.behandlinger.behandlingstema;

const LAND_LABEL = "I hvilke land skal arbeidet/næringen utføres i?";

let form: UseFormReturn<FieldValues>;

function TestWrapper({ defaultValues }: { defaultValues: FieldValues }) {
  const methods = useForm({ defaultValues });
  form = methods;
  return (
    <FormProvider {...methods}>
      <OpprettSak />
    </FormProvider>
  );
}

const renderOpprettSak = async (verdier: FieldValues = {}) => {
  const result = renderWithProviders(
    <TestWrapper defaultValues={{ hovedpart: BRUKER, opprettBehandling: true, soknadsland: [], ...verdier }} />,
  );
  // Vent på at sakstyper er hentet
  await screen.findByRole("option", { name: "EU/EØS-land" });
  return result;
};

describe("OpprettSak", () => {
  it.each([UTSENDT_SELVSTENDIG, UTSENDT_ARBEIDSTAKER, ARBEID_NORGE_BOSATT_ANNET_LAND])(
    "Opprett Sak. Skal ha fra/til dato og liste over land (%s)",
    async (behandlingstema) => {
      await renderOpprettSak({
        sakstype: EU_EOS,
        sakstema: MEDLEMSKAP_LOVVALG,
        behandlingstema,
        behandlingstype: FØRSTEGANG,
      });

      expect(screen.getByLabelText("Fra")).toBeInTheDocument();
      expect(screen.getByLabelText("Til")).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: LAND_LABEL })).toBeInTheDocument(); // MultiSelect har tom label
      expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    },
  );

  it("Opprett sak, skal ikke ha tilvalg", async () => {
    await renderOpprettSak({
      sakstype: TRYGDEAVTALE,
      sakstema: MEDLEMSKAP_LOVVALG,
      behandlingstema: YRKESAKTIV,
    });

    expect(screen.queryByLabelText("Fra")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Til")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: LAND_LABEL })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("Opprett sak. Skal ha fra/til dato, valg av land, radio knapper", async () => {
    await renderOpprettSak({
      sakstype: EU_EOS,
      sakstema: MEDLEMSKAP_LOVVALG,
      behandlingstema: ARBEID_FLERE_LAND,
      behandlingstype: FØRSTEGANG,
    });

    expect(screen.getByLabelText("Fra")).toBeInTheDocument();
    expect(screen.getByLabelText("Til")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: LAND_LABEL })).toBeInTheDocument(); // MultiSelect har tom label
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });

  it("Sakstype-dropdown er readOnly når utenlandsk trygdemyndighet er utenfor tillatte landkombinasjoner", async () => {
    // "AF" er ikke trygdeavtaleland/EU-EØS-land, så sakstype låses (settes automatisk i avsenderflyten)
    await renderOpprettSak({ sakstype: EU_EOS, utenlandskTrygdemyndighetLandkode: "AF" });

    // Låseikonet legger "Skrivebeskyttet" i label-teksten, derfor regex
    const sakstypeSelect = screen.getByLabelText(/Sakstype/);
    expect(sakstypeSelect).not.toBeDisabled();
    expect(sakstypeSelect.closest(".aksel-form-field")).toHaveClass("aksel-form-field--readonly");
  });

  it("Sakstype-dropdown er IKKE readOnly uten utenlandsk trygdemyndighet", async () => {
    await renderOpprettSak({ sakstype: EU_EOS });

    const sakstypeSelect = screen.getByLabelText("Sakstype");
    expect(sakstypeSelect).not.toBeDisabled();
    expect(sakstypeSelect.closest(".aksel-form-field")).not.toHaveClass("aksel-form-field--readonly");
  });

  it("velger førstegangsbehandling automatisk og nullstiller etterfølgende felter når sakstype endres", async () => {
    const user = userEvent.setup();
    await renderOpprettSak({ sakstype: EU_EOS, sakstema: MEDLEMSKAP_LOVVALG });

    await screen.findByRole("option", { name: "Yrkesaktiv" });
    await user.selectOptions(screen.getByLabelText("Behandlingstema"), YRKESAKTIV);
    await waitFor(() => expect(form.getValues("behandlingstype")).toBe(FØRSTEGANG));

    await user.selectOptions(screen.getByLabelText("Sakstype"), TRYGDEAVTALE);

    expect(form.getValues("sakstype")).toBe(TRYGDEAVTALE);
    expect(form.getValues("sakstema")).toBeNull();
    expect(form.getValues("behandlingstema")).toBeNull();
    expect(form.getValues("behandlingstype")).toBeNull();
  });
});
