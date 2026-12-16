import * as Types from "./types";

export const oppdaterVerdier = (verdier: Types.Verdier): Types.Action => ({
  type: Types.OPPDATER_VERDIER,
  verdier,
});

export const oppdaterGyldig = (gyldig: boolean): Types.Action => ({ type: Types.OPPDATER_GYLDIG, gyldig });

export const nullstill = (): Types.Action => ({ type: Types.NULLSTILL });
