import { describe, it, expect } from "vitest";
import MKV from "../../../melosyskodeverk";
import { MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING } from "../../../featuretoggle/toggleNavn";
import { harPeriodeOgTrygdeavgiftSteg } from "./norskLovvalgFlyt";

const { ARBEID_KUN_NORGE, UTSENDT_ARBEIDSTAKER } = MKV.Koder.behandlinger.behandlingstema;

const lagPropsLight = (overrides = {}) => ({
  behandlingstema: { kode: ARBEID_KUN_NORGE },
  avklartefakta: [
    {
      avklartefaktaKode: MKV.Koder.avklartefaktatyper.YRKESGRUPPE,
      fakta: [MKV.Koder.yrker.yrkesgrupper.ORDINAER],
    },
  ],
  arbeidsland: [{ kode: MKV.Koder.landkoder.NO }],
  featureToggles: { [MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING]: true },
  generiskStegRedigerbart: true,
  oppsummering: { behandlingsstatus: { kode: "UNDER_BEHANDLING" }, endretDato: new Date().toISOString() },
  ...overrides,
});

describe("harPeriodeOgTrygdeavgiftSteg", () => {
  it("er sann for arbeid kun Norge med ordinær yrkesgruppe og arbeidsland Norge når toggle er på", () => {
    expect(harPeriodeOgTrygdeavgiftSteg(lagPropsLight())).toBe(true);
  });

  it("er usann når toggle er av", () => {
    expect(
      harPeriodeOgTrygdeavgiftSteg(
        lagPropsLight({ featureToggles: { [MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING]: false } }),
      ),
    ).toBe(false);
  });

  it("er usann for utsendt arbeidstaker med arbeidsland Norge", () => {
    expect(harPeriodeOgTrygdeavgiftSteg(lagPropsLight({ behandlingstema: { kode: UTSENDT_ARBEIDSTAKER } }))).toBe(
      false,
    );
  });

  it("er usann uten ordinær yrkesgruppe", () => {
    expect(harPeriodeOgTrygdeavgiftSteg(lagPropsLight({ avklartefakta: [] }))).toBe(false);
  });
});
