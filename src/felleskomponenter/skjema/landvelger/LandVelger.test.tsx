import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen } from "@testing-library/react";
import { reduxForm } from "redux-form";

import LandVelger from "./LandVelger";
import { renderWithProviders } from "../../../ducks/test-utils/renderWithProviders";

// onChange er reservert av reduxForm, derfor vedEndring
const WrappedLandVelger = reduxForm<any, any>({ form: "test" })(({ vedEndring, ...props }: any) => (
  <LandVelger {...props} onChange={vedEndring} />
));
const land = [
  { kode: "SE", term: "Sverige" },
  { kode: "DK", term: "Danmark" },
];

const visValg = async () => {
  await userEvent.click(screen.getByRole("combobox", { name: "Land" }));
  return screen.queryAllByRole("option");
};

describe("LandVelger (redux-form)", () => {
  it("viser landene som sendes inn", async () => {
    renderWithProviders(<WrappedLandVelger feltNavn="land" label="Land" land={land} />);

    const valg = await visValg();
    expect(valg.map((v) => v.textContent)).toEqual(["Sverige", "Danmark"]);
  });

  it("viser landkode når visLandkode er satt", async () => {
    renderWithProviders(<WrappedLandVelger feltNavn="land" label="Land" land={land} visLandkode />);

    expect((await visValg())[0]).toHaveTextContent("Sverige (SE)");
  });

  it("lar brukeren velge flere land når multiple er satt", async () => {
    const onChange = vi.fn();
    renderWithProviders(<WrappedLandVelger feltNavn="land" label="Land" land={land} multiple vedEndring={onChange} />);

    await userEvent.click((await visValg())[0]);
    await userEvent.click(screen.getByRole("option", { name: "Danmark" }));

    expect(onChange).toHaveBeenLastCalledWith(["SE", "DK"]);
  });
});
