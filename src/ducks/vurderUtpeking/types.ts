export const OPPDATER_VERDIER = "vurderUtpeking/OPPDATER_VERDIER";
export const OPPDATER_GYLDIG = "vurderUtpeking/OPPDATER_GYLDIG";
export const NULLSTILL = "vurderUtpeking/NULLSTILL";

export interface Verdier {
  fom?: string;
  tom?: string;
  lovvalgsbestemmelse?: string;
  lovvalgsland?: string;
  utpekingVurdering?: string;
  overgangsregelbestemmelser?: string[];
}

export interface State {
  verdier: Verdier | null;
  gyldig: boolean;
}

interface OppdaterVerdierAction {
  type: typeof OPPDATER_VERDIER;
  verdier: Verdier;
}

interface OppdaterGyldigAction {
  type: typeof OPPDATER_GYLDIG;
  gyldig: boolean;
}

interface NullstillAction {
  type: typeof NULLSTILL;
}

export type Action = OppdaterVerdierAction | OppdaterGyldigAction | NullstillAction;
