import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FieldValues, FormProvider, useForm, UseFormReturn } from "react-hook-form";

import AvsenderUtenlandskTrygdemyndighet from "./avsenderUtenlandskTrygdemyndighet";

let form: UseFormReturn<FieldValues>;

interface TestWrapperProps {
  landkode?: string | null;
  fullmektigLandEndret?: (landkode: string) => void;
}

function TestWrapper({ landkode = null, fullmektigLandEndret = vi.fn() }: TestWrapperProps) {
  const methods = useForm<FieldValues>({ defaultValues: { utenlandskTrygdemyndighetLandkode: landkode } });
  form = methods;
  return (
    <FormProvider {...methods}>
      <AvsenderUtenlandskTrygdemyndighet fullmektigLandEndret={fullmektigLandEndret} />
    </FormProvider>
  );
}

describe("AvsenderUtenlandskTrygdemyndighet", () => {
  it("rendrer landvelger med label", () => {
    render(<TestWrapper />);
    expect(screen.getByLabelText("Land")).toBeInTheDocument();
    expect(screen.getByText("Avsender:")).toBeInTheDocument();
  });

  it("viser trygdemyndighet-tekst når landkode er satt", () => {
    render(<TestWrapper landkode="SE" />);
    expect(screen.getByText("Trygdemyndighet i Sverige")).toBeInTheDocument();
  });

  it("viser ikke trygdemyndighet-tekst når landkode mangler", () => {
    render(<TestWrapper />);
    expect(screen.queryByText(/Trygdemyndighet i/)).not.toBeInTheDocument();
  });

  it("lagrer valgt land og varsler om endringen", async () => {
    const fullmektigLandEndret = vi.fn();
    render(<TestWrapper fullmektigLandEndret={fullmektigLandEndret} />);

    await userEvent.type(screen.getByLabelText("Land"), "Sverige{Enter}");

    expect(form.getValues("utenlandskTrygdemyndighetLandkode")).toBe("SE");
    expect(fullmektigLandEndret).toHaveBeenCalledWith("SE");
    expect(screen.getByText("Trygdemyndighet i Sverige")).toBeInTheDocument();
  });

  it("velger ikke land når teksten ikke treffer et land", async () => {
    const fullmektigLandEndret = vi.fn();
    render(<TestWrapper fullmektigLandEndret={fullmektigLandEndret} />);

    await userEvent.type(screen.getByLabelText("Land"), "Svxyz{Enter}");

    expect(form.getValues("utenlandskTrygdemyndighetLandkode")).toBeNull();
    expect(fullmektigLandEndret).not.toHaveBeenCalled();
    expect(screen.queryByText(/Trygdemyndighet i/)).not.toBeInTheDocument();
  });
});
