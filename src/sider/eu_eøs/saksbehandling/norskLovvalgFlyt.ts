import moment from "moment";

import MKV from "../../../melosyskodeverk";
import { MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING } from "../../../featuretoggle/toggleNavn";
import { FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_ARBEID_KUN_NORGE } from "../../../utils/dato";

// Hver flyt får periode- og trygdeavgiftssteg bak sin egen toggle, slik at de kan prodsettes hver for seg.
const FORSKUDDSFAKTURERING_TOGGLE_PER_BEHANDLINGSTEMA: Record<string, string> = {
  [MKV.Koder.behandlinger.behandlingstema.ARBEID_KUN_NORGE]: MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING,
};

export interface NorskLovvalgPropsLight {
  behandlingstema: { kode: string };
  avklartefakta: { avklartefaktaKode?: string; fakta: string[] }[];
  arbeidsland: { kode: string }[];
  featureToggles?: Record<string, boolean>;
  generiskStegRedigerbart: boolean;
  oppsummering: { behandlingsstatus: { kode: string }; endretDato: string };
}

export const erNorskLovvalgFlyt = (propsLight: NorskLovvalgPropsLight): boolean => {
  const behandlingstema = propsLight.behandlingstema.kode;
  const erUtsendt =
    behandlingstema === MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER ||
    behandlingstema === MKV.Koder.behandlinger.behandlingstema.UTSENDT_SELVSTENDIG;
  const erArbeidKunNorge = behandlingstema === MKV.Koder.behandlinger.behandlingstema.ARBEID_KUN_NORGE;

  const erOrdinaerYrkesgruppe = propsLight.avklartefakta.some(
    (avklartfakta) =>
      avklartfakta.avklartefaktaKode === MKV.Koder.avklartefaktatyper.YRKESGRUPPE &&
      avklartfakta.fakta[0] === MKV.Koder.yrker.yrkesgrupper.ORDINAER,
  );
  const harArbeidslandNorge = propsLight.arbeidsland.some((land) => land.kode === MKV.Koder.landkoder.NO);

  return (erUtsendt || erArbeidKunNorge) && erOrdinaerYrkesgruppe && harArbeidslandNorge;
};

// Behandlinger avsluttet før prodsetting vises med de nye stegene, men har ingen trygdeavgift fastsatt i Melosys.
export const erAvsluttetFørForskuddsfakturering = (propsLight: NorskLovvalgPropsLight): boolean => {
  const { behandlingsstatus, endretDato } = propsLight.oppsummering;
  return (
    !propsLight.generiskStegRedigerbart &&
    behandlingsstatus.kode === MKV.Koder.behandlinger.behandlingsstatus.AVSLUTTET &&
    moment(endretDato).isBefore(FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_ARBEID_KUN_NORGE)
  );
};

export const harPeriodeOgTrygdeavgiftSteg = (propsLight: NorskLovvalgPropsLight): boolean => {
  const toggle = FORSKUDDSFAKTURERING_TOGGLE_PER_BEHANDLINGSTEMA[propsLight.behandlingstema.kode];
  return !!toggle && !!propsLight.featureToggles?.[toggle] && erNorskLovvalgFlyt(propsLight);
};
