import { describe, expect, it } from "vitest";
import MKV from "../../melosyskodeverk";
import { FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND } from "../../utils/dato";
import { erAvsluttetFørForskuddsfaktureringAvtaleland } from "./avsluttetFørForskuddsfaktureringAvtaleland";

const { AVSLUTTET, UNDER_BEHANDLING } = MKV.Koder.behandlinger.behandlingsstatus;

const FØR_PRODUKSJON = FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND.clone().subtract(1, "days").toISOString();
const ETTER_PRODUKSJON = FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND.clone().add(1, "days").toISOString();

const oppsummering = (status: string, endretDato: string) => ({ behandlingsstatus: { kode: status }, endretDato });

describe("erAvsluttetFørForskuddsfaktureringAvtaleland", () => {
  it("er true for en behandling avsluttet før prodsetting", () => {
    expect(erAvsluttetFørForskuddsfaktureringAvtaleland(false, oppsummering(AVSLUTTET, FØR_PRODUKSJON))).toBe(true);
  });

  it("er false for en behandling avsluttet etter prodsetting", () => {
    expect(erAvsluttetFørForskuddsfaktureringAvtaleland(false, oppsummering(AVSLUTTET, ETTER_PRODUKSJON))).toBe(false);
  });

  it("er false for en åpen behandling som en kollega ser uten å kunne redigere", () => {
    expect(erAvsluttetFørForskuddsfaktureringAvtaleland(false, oppsummering(UNDER_BEHANDLING, FØR_PRODUKSJON))).toBe(
      false,
    );
  });

  it("er false når behandlingen er redigerbar", () => {
    expect(erAvsluttetFørForskuddsfaktureringAvtaleland(true, oppsummering(AVSLUTTET, FØR_PRODUKSJON))).toBe(false);
  });
});
