import { describe, it, expect, vi } from "vitest";
import Vedtak from "./vedtak";
import MKV from "../../../../melosyskodeverk";
import { MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import { VurderingVedtak11_3_og_13_3a } from "../../stegKomponenter/vurderingVedtak11_3_og_13_3a/vurderingVedtak11_3_og_13_3a";

const lagArbeidKunNorgePropsLight = (toggle: boolean) => ({
  behandlingstema: { kode: MKV.Koder.behandlinger.behandlingstema.ARBEID_KUN_NORGE },
  avklartefakta: [
    { avklartefaktaKode: MKV.Koder.avklartefaktatyper.YRKESGRUPPE, fakta: [MKV.Koder.yrker.yrkesgrupper.ORDINAER] },
  ],
  arbeidsland: [{ kode: MKV.Koder.landkoder.NO }],
  featureToggles: { [MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING]: toggle },
  generiskStegRedigerbart: true,
  oppsummering: {
    behandlingsstatus: { kode: MKV.Koder.behandlinger.behandlingsstatus.UNDER_BEHANDLING },
    endretDato: "2026-11-05",
  },
  tilgjengeligeHandlers: {
    tilbake: vi.fn(),
    validerMottatteOpplysninger: vi.fn(),
    hentFullmektig: vi.fn().mockResolvedValue([]),
  },
});

const hentRelevanteData = (toggle: boolean) => {
  const propsLight = lagArbeidKunNorgePropsLight(toggle);
  const steg = new Vedtak(propsLight, 4);
  expect(steg.komponent).toBe(VurderingVedtak11_3_og_13_3a);
  return steg.samleRelevanteData(propsLight);
};

describe("Vedtak steg-klasse for arbeid kun Norge", () => {
  it("skjuler periode i vedtakssteget når toggle er på", () => {
    expect(hentRelevanteData(true).visPeriode).toBe(false);
  });

  it("viser periode i vedtakssteget når toggle er av", () => {
    expect(hentRelevanteData(false).visPeriode).toBe(true);
  });

  it("viser fritekst om trygdeavgift bare når saken har trygdeavgiftssteg", () => {
    expect(hentRelevanteData(true).visTrygdeavgiftFritekst).toBe(true);
    expect(hentRelevanteData(false).visTrygdeavgiftFritekst).toBe(false);
  });
});
