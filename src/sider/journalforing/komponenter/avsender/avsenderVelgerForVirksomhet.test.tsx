import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn } from "react-hook-form";

import MKV from "../../../../melosyskodeverk";
import * as KV from "../../../../kodeverk";
import { AvsenderVelgerForVirksomhet } from "./avsenderVelgerForVirksomhet";

let form: UseFormReturn<FieldValues>;

function TestWrapper({ avsenderType = null }: { avsenderType?: string | null }) {
  const methods = useForm<FieldValues>({
    defaultValues: {
      avsenderType,
      avsenderID: null,
      avsenderNavn: null,
      virksomhetOrgnr: "999999999",
      virksomhetNavn: "Ståles Stål AS",
    },
  });
  form = methods;
  return (
    <FormProvider {...methods}>
      <AvsenderVelgerForVirksomhet mottaksKanalErElektronisk={false} />
    </FormProvider>
  );
}

describe("AvsenderVelgerForVirksomhet", () => {
  it("rendrer legend-tekst", () => {
    render(<TestWrapper />);
    expect(screen.getByText("Hvem er avsender?")).toBeInTheDocument();
  });

  it("rendrer Virksomhet og Fritekst radio-valg", () => {
    render(<TestWrapper />);
    expect(screen.getByLabelText("Virksomhet")).toBeInTheDocument();
    expect(screen.getByLabelText("Fritekst")).toBeInTheDocument();
  });

  it("kopierer virksomheten til avsender når Virksomhet velges", async () => {
    render(<TestWrapper avsenderType={KV.AvsenderTyper.FRITEKST} />);

    await userEvent.click(screen.getByLabelText("Virksomhet"));

    expect(form.getValues()).toMatchObject({
      avsenderType: MKV.Koder.avsendertyper.ORGANISASJON,
      avsenderID: "999999999",
      avsenderNavn: "Ståles Stål AS",
    });
  });

  it("tømmer avsender og viser fritekstfelt når Fritekst velges", async () => {
    render(<TestWrapper avsenderType={MKV.Koder.avsendertyper.ORGANISASJON} />);
    form.setValue("avsenderID", "999999999");
    form.setValue("avsenderNavn", "Ståles Stål AS");

    await userEvent.click(screen.getByLabelText("Fritekst"));
    expect(form.getValues()).toMatchObject({
      avsenderType: KV.AvsenderTyper.FRITEKST,
      avsenderID: null,
      avsenderNavn: null,
    });

    await userEvent.type(screen.getByRole("textbox"), "Ola Nordmann");
    expect(form.getValues("avsenderNavn")).toBe("Ola Nordmann");
  });
});
