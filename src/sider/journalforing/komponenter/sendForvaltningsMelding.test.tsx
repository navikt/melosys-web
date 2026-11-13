import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn } from "react-hook-form";

import MKV from "../../../melosyskodeverk";
import * as KV from "../../../kodeverk";
import SendForvaltningsMelding, { AdresseOpplysninger } from "./sendForvaltningsMelding";

const { BRUKER, AVSENDER, INGEN } = MKV.Koder.forvaltningsmeldingMottaker;

let form: UseFormReturn<FieldValues>;

interface TestWrapperProps {
  avsenderType?: string;
  adresseOpplysninger?: AdresseOpplysninger;
}

function TestWrapper({
  avsenderType = MKV.Koder.avsendertyper.PERSON,
  adresseOpplysninger = { harBrukerAdresse: true, harAvsenderAdresse: false },
}: TestWrapperProps) {
  const methods = useForm<FieldValues>({ defaultValues: { forvaltningsmeldingMottaker: null } });
  form = methods;
  return (
    <FormProvider {...methods}>
      <SendForvaltningsMelding avsenderType={avsenderType} adresseOpplysninger={adresseOpplysninger} />
    </FormProvider>
  );
}

const brukerRadio = () => screen.getByRole("radio", { name: /sendes automatisk til bruker/ });
const avsenderRadio = () => screen.queryByRole("radio", { name: /sendes automatisk til avsender/ });
const neiRadio = () => screen.getByRole("radio", { name: /sende melding senere/ });

describe("SendForvaltningsMelding", () => {
  it("rendrer legend-tekst", () => {
    render(<TestWrapper />);
    expect(screen.getByText(/melding om saksbehandlingtid/)).toBeInTheDocument();
  });

  it("rendrer bruker-radio og nei-radio, og velger bruker når bruker har adresse", () => {
    render(<TestWrapper />);
    expect(brukerRadio()).toBeChecked();
    expect(neiRadio()).not.toBeChecked();
    expect(avsenderRadio()).not.toBeInTheDocument();
    expect(form.getValues("forvaltningsmeldingMottaker")).toBe(BRUKER);
  });

  it("viser avsender-radio for ANNEN_PERSON_ELLER_VIRKSOMHET og lagrer valget i skjemaet", async () => {
    render(
      <TestWrapper
        avsenderType={KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET}
        adresseOpplysninger={{ harBrukerAdresse: true, harAvsenderAdresse: true }}
      />,
    );

    await userEvent.click(avsenderRadio()!);

    expect(avsenderRadio()).toBeChecked();
    expect(form.getValues("forvaltningsmeldingMottaker")).toBe(AVSENDER);
  });

  it("viser advarsel, deaktiverer bruker-radio og velger nei når bruker mangler adresse", () => {
    render(<TestWrapper adresseOpplysninger={{ harBrukerAdresse: false, harAvsenderAdresse: false }} />);
    expect(screen.getByText(/manglende eller ugyldig adresse/)).toBeInTheDocument();
    expect(brukerRadio()).toBeDisabled();
    expect(neiRadio()).toBeChecked();
    expect(form.getValues("forvaltningsmeldingMottaker")).toBe(INGEN);
  });
});
