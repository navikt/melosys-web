import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn, useWatch } from "react-hook-form";

import MKV from "../../../melosyskodeverk";
import * as KV from "../../../kodeverk";
import JournalforingGjelder from "./journalforingGjelder";

const { BRUKER, VIRKSOMHET } = MKV.Koder.aktoersroller;
const brukerTerm = KV.kodeTilTerm(BRUKER, MKV.KTObjects.aktoersroller);
const virksomhetTerm = KV.kodeTilTerm(VIRKSOMHET, MKV.KTObjects.aktoersroller);

let form: UseFormReturn<FieldValues>;

function Hovedpart() {
  const hovedpart = useWatch({ name: "hovedpart" });
  return <JournalforingGjelder hovedpart={hovedpart} journalpostBrukerID="123" journalpostVirksomhetOrgnr="987" />;
}

function TestWrapper({ defaultValues }: { defaultValues: FieldValues }) {
  const methods = useForm({ defaultValues });
  form = methods;
  return (
    <FormProvider {...methods}>
      <Hovedpart />
    </FormProvider>
  );
}

const startverdier = {
  hovedpart: BRUKER,
  brukerID: "123",
  brukerNavn: "Ola Nordmann",
  virksomhetOrgnr: null,
  virksomhetNavn: null,
  sakstype: "EU_EOS",
  sakstema: "MEDLEMSKAP_LOVVALG",
  behandlingstema: "YRKESAKTIV",
  behandlingstype: "FØRSTEGANG",
  avsenderID: "123",
  avsenderNavn: "Ola Nordmann",
  avsenderType: MKV.Koder.avsendertyper.PERSON,
};

describe("JournalforingGjelder", () => {
  it("rendrer tittel", () => {
    render(<TestWrapper defaultValues={startverdier} />);
    expect(screen.getByText("Hvem skal dokumentet journalføres på?")).toBeInTheDocument();
  });

  it("viser radioknapper for BRUKER og VIRKSOMHET med verdien fra skjemaet valgt", () => {
    render(<TestWrapper defaultValues={startverdier} />);
    expect(screen.getByLabelText(brukerTerm)).toHaveAttribute("value", BRUKER);
    expect(screen.getByLabelText(virksomhetTerm)).toHaveAttribute("value", VIRKSOMHET);
    expect(screen.getByLabelText(brukerTerm)).toBeChecked();
  });

  it("bytte til virksomhet nullstiller sak og avsender og henter orgnr fra journalposten", async () => {
    render(<TestWrapper defaultValues={startverdier} />);

    await userEvent.click(screen.getByLabelText(virksomhetTerm));

    expect(screen.getByLabelText(virksomhetTerm)).toBeChecked();
    expect(form.getValues()).toEqual({
      ...startverdier,
      hovedpart: VIRKSOMHET,
      brukerID: null,
      brukerNavn: null,
      virksomhetOrgnr: "987",
      virksomhetNavn: null,
      sakstype: null,
      sakstema: null,
      behandlingstema: null,
      behandlingstype: null,
      avsenderID: null,
      avsenderNavn: null,
      avsenderType: null,
    });
  });

  it("bytte til bruker henter brukerID fra journalposten og nullstiller virksomhet", async () => {
    render(
      <TestWrapper
        defaultValues={{
          ...startverdier,
          hovedpart: VIRKSOMHET,
          brukerID: null,
          virksomhetOrgnr: "555",
          virksomhetNavn: "AS",
        }}
      />,
    );

    await userEvent.click(screen.getByLabelText(brukerTerm));

    expect(form.getValues()).toMatchObject({
      hovedpart: BRUKER,
      brukerID: "123",
      virksomhetOrgnr: null,
      virksomhetNavn: null,
      sakstype: null,
      avsenderType: null,
    });
  });
});
