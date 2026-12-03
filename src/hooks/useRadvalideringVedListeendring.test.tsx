import { yupResolver } from "@hookform/resolvers/yup";
import { act, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { array, object, string } from "yup";
import { useFeltlisteMedRadvalidering, useRadvalideringVedListeendring } from "./useRadvalideringVedListeendring";

const schema = object({
  perioder: array()
    .of(object({ fom: string().required("Må fylles ut") }))
    .min(1, "Minst en periode"),
});

let triggerAlle: () => Promise<boolean>;

const Perioder = () => {
  const radvalidering = useRadvalideringVedListeendring();
  const {
    control,
    register,
    trigger,
    formState: { errors },
  } = useForm({
    resolver: radvalidering.resolver(yupResolver(schema)),
    mode: "onChange",
    defaultValues: { perioder: [{ fom: "01.01.2024" }] },
  });
  const { fields, append, remove } = useFeltlisteMedRadvalidering({ control, name: "perioder" }, radvalidering);
  triggerAlle = trigger;

  return (
    <>
      {fields.map((field, index) => (
        <div key={field.id}>
          <input {...register(`perioder.${index}.fom`)} />
          {errors.perioder?.[index]?.fom && <span>{errors.perioder[index]?.fom?.message}</span>}
        </div>
      ))}
      {errors.perioder?.root && <span>{errors.perioder.root.message}</span>}
      <button onClick={() => append({ fom: "" })}>Legg til</button>
      <button
        onClick={async () => {
          append({ fom: "" });
          await trigger("perioder");
        }}
      >
        Legg til og valider
      </button>
      <button onClick={() => remove(0)}>Fjern første</button>
    </>
  );
};

describe("useFeltlisteMedRadvalidering", () => {
  it("viser ikke feil i en ny, urørt rad før skjemaet valideres", async () => {
    render(<Perioder />);

    await act(async () => screen.getByText("Legg til").click());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Må fylles ut")).toBeNull();

    await act(async () => {
      await triggerAlle();
    });
    expect(screen.getByText("Må fylles ut")).toBeDefined();
  });

  it("beholder radfeil når lista valideres i samme handler som listeendringen", async () => {
    render(<Perioder />);

    await act(async () => screen.getByText("Legg til og valider").click());
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.getByText("Må fylles ut")).toBeDefined();
  });

  it("viser rotfeil når siste rad fjernes", async () => {
    render(<Perioder />);

    await act(async () => screen.getByText("Fjern første").click());

    await waitFor(() => expect(screen.getByText("Minst en periode")).toBeDefined());
  });
});
