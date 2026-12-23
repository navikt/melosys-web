import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { VedtaksbrevFritekstTeller } from "./vedtaksbrevFritekstTeller";

describe("VedtaksbrevFritekstTeller", () => {
  it("viser hele grensen når feltet er tomt", () => {
    render(<VedtaksbrevFritekstTeller verdi={null} />);

    expect(screen.getByText("4000 tegn igjen")).toBeInTheDocument();
  });

  it("teller byte, så æ, ø og å teller dobbelt", () => {
    render(<VedtaksbrevFritekstTeller verdi="æøå" />);

    expect(screen.getByText("3994 tegn igjen")).toBeInTheDocument();
  });

  it("viser hvor mye som er for langt", () => {
    render(<VedtaksbrevFritekstTeller verdi={"a".repeat(4003)} />);

    expect(screen.getByText("3 tegn for mye")).toHaveClass("fritekst_teller--error");
  });
});
