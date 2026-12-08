import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { fakturaserierTypes } from "../../../../ducks/fakturaserier";
import Fakturainformasjon from "./fakturainformasjon";

const opprettFakturalinje = (belop: number) => ({
  periodeFra: "2025-01-01",
  periodeTil: "2025-03-31",
  beskrivelse: "Testlinje",
  belop,
  antall: 1,
  enhetsprisPerManed: belop,
});

const opprettFaktura = (
  fakturaLinje: ReturnType<typeof opprettFakturalinje>[],
  overstyringer: Record<string, unknown> = {},
) => ({
  fakturaReferanse: "FAKTURA-TEST",
  datoBestilt: "2025-01-01",
  sistOppdatert: "2025-01-01",
  status: fakturaserierTypes.FakturaStatus.BESTILT,
  fakturaLinje,
  periodeFra: "2025-01-01",
  periodeTil: "2025-03-31",
  eksternFakturaStatus: [],
  beskrivelse: null,
  ...overstyringer,
});

const visFaktura = (faktura: ReturnType<typeof opprettFaktura>) =>
  renderWithProviders(<Fakturainformasjon />, {
    preloadedState: {
      fakturaserier: {
        status: "OK",
        data: [{ fakturaserieReferanse: "SERIE-TEST", faktura: [faktura] }],
      },
    },
  });

describe("Fakturainformasjon", () => {
  it("skjuler nullinje uten tilbakemelding fra OeBS", () => {
    visFaktura(opprettFaktura([opprettFakturalinje(0)], { eksternFakturaStatus: [] }));

    expect(screen.queryByText("Bestilt")).toBeNull();
  });

  it("skjuler fakturalinjer som summerer til null", () => {
    visFaktura(opprettFaktura([opprettFakturalinje(150), opprettFakturalinje(-150)]));

    expect(screen.queryByText("Bestilt")).toBeNull();
  });

  it("viser faktura med positiv totalsum", () => {
    visFaktura(opprettFaktura([opprettFakturalinje(150)]));

    expect(screen.getByText("Bestilt")).toBeDefined();
  });

  it("viser faktura med negativ totalsum", () => {
    visFaktura(opprettFaktura([opprettFakturalinje(-150)]));

    expect(screen.getByText("Bestilt")).toBeDefined();
  });

  it("viser positiv totalsum selv om ubetaltBelop er null", () => {
    visFaktura(
      opprettFaktura([opprettFakturalinje(150)], {
        eksternFakturaStatus: [
          { dato: "2025-01-02", status: fakturaserierTypes.FakturaStatus.BESTILT, ubetaltBelop: 0 },
        ],
      }),
    );

    expect(screen.getByText("Bestilt")).toBeDefined();
  });

  it("skjuler faktura med ugyldig status", () => {
    visFaktura(opprettFaktura([opprettFakturalinje(150)], { status: fakturaserierTypes.FakturaStatus.BETALT }));

    expect(screen.queryByText("Bestilt")).toBeNull();
  });
});
