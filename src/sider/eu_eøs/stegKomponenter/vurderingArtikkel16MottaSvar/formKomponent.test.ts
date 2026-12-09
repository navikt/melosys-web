import { describe, it, expect } from "vitest";

import MKV from "../../../../melosyskodeverk";
import { erLikeSvar } from "./formKomponent";

const { INNVILGELSE, DELVIS_INNVILGELSE } = MKV.Koder.anmodningsperiodesvartyper;

const svar = {
  anmodningsperiodeSvarType: DELVIS_INNVILGELSE,
  endretPeriode: { fom: "2026-02-01", tom: "2026-10-31" },
  begrunnelseFritekst: "begrunnelse",
};

describe("erLikeSvar", () => {
  it("er sann når svaret er det samme som er lagret", () => {
    expect(erLikeSvar(svar, { ...svar, endretPeriode: { ...svar.endretPeriode } })).toBe(true);
  });

  it("behandler manglende og tomme felter i lagret svar som null", () => {
    const innvilgelse = {
      anmodningsperiodeSvarType: INNVILGELSE,
      endretPeriode: { fom: null, tom: null },
      begrunnelseFritekst: null,
    };
    expect(erLikeSvar(innvilgelse, { anmodningsperiodeSvarType: INNVILGELSE, begrunnelseFritekst: "" })).toBe(true);
  });

  it.each([
    ["svartype", { anmodningsperiodeSvarType: INNVILGELSE }],
    ["periode", { endretPeriode: { fom: "2026-03-01", tom: "2026-10-31" } }],
    ["begrunnelse", { begrunnelseFritekst: "annen" }],
  ])("er usann når %s er endret", (_, endring) => {
    expect(erLikeSvar(svar, { ...svar, ...endring })).toBe(false);
  });

  it("er usann når ingen svar er lagret", () => {
    expect(erLikeSvar(svar, {})).toBe(false);
  });
});
