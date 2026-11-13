import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn } from "react-hook-form";

import AvsenderAnnenPersonEllerVirksomhet from "./avsenderAnnenPersonEllerVirksomhet";

let form: UseFormReturn<FieldValues>;

function TestWrapper({
  avsenderNavn = null,
  hentOgVisAvsender = vi.fn(),
}: {
  avsenderNavn?: string | null;
  hentOgVisAvsender?: (ident: string) => void;
}) {
  const methods = useForm<FieldValues>({ defaultValues: { avsenderID: null, avsenderNavn } });
  form = methods;
  return (
    <FormProvider {...methods}>
      <AvsenderAnnenPersonEllerVirksomhet hentOgVisAvsender={hentOgVisAvsender} />
    </FormProvider>
  );
}

describe("AvsenderAnnenPersonEllerVirksomhet", () => {
  it("rendrer input-felt med riktig label", () => {
    render(<TestWrapper />);
    expect(screen.getByLabelText("F.nr./d-nr. eller org.nr.")).toBeInTheDocument();
  });

  it("rendrer Navn-label", () => {
    render(<TestWrapper />);
    expect(screen.getByText(/Navn:/)).toBeInTheDocument();
  });

  it("viser avsenderNavn fra skjemaet", () => {
    render(<TestWrapper avsenderNavn="Test Firma AS" />);
    expect(screen.getByText("Test Firma AS")).toBeInTheDocument();
  });

  it("lagrer avsenderID og slår opp avsender når identen endres", async () => {
    const hentOgVisAvsender = vi.fn();
    render(<TestWrapper hentOgVisAvsender={hentOgVisAvsender} />);

    await userEvent.type(screen.getByLabelText("F.nr./d-nr. eller org.nr."), "999 999 999");

    expect(form.getValues("avsenderID")).toBe("999999999");
    expect(hentOgVisAvsender).toHaveBeenLastCalledWith("999999999");
  });
});
