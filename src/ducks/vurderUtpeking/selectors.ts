import { createSelector } from "reselect";
import { RootState } from "AppTypes";

import MKV from "../../melosyskodeverk";
import * as Types from "./types";

const INGEN_VERDIER: Types.Verdier = {};
const INGEN_OVERGANGSREGLER: string[] = [];

const VurderUtpekingSelector = (state: RootState) => state.vurderUtpeking;

const LagredeVerdierSelector = createSelector(VurderUtpekingSelector, (vurderUtpeking) => vurderUtpeking.verdier);

export const VerdierSelector = createSelector(LagredeVerdierSelector, (verdier) => verdier ?? INGEN_VERDIER);

export const UtpekingVurderingSelector = createSelector(VerdierSelector, (verdier) => verdier.utpekingVurdering);

export const UtpekingAvvistSelector = createSelector(
  UtpekingVurderingSelector,
  (vurdering) => vurdering === MKV.Koder.utfallregistreringunntak.IKKE_GODKJENT,
);

export const GyldigSelector = createSelector(VurderUtpekingSelector, (vurderUtpeking) => vurderUtpeking.gyldig);

export const OvergangsregelbestemmelserSelector = createSelector(LagredeVerdierSelector, (verdier) =>
  verdier ? verdier.overgangsregelbestemmelser : INGEN_OVERGANGSREGLER,
);
