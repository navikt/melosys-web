/**
 * Selectors
 * -----------------------------------------------------------------------------------------
 * Målet med selectorer er å samle funksjonalitet som behandler, itererer og omformer
 * data slik at denne logikken kan benyttes flere steder i applikasjonen - ikke bare ett sted.
 */

import { createSelector } from "reselect";

const JournalforingSelector = createSelector(
  (state) => state.journalforing || {},
  (journalforing) => journalforing,
);

export const JournalforingAlle = createSelector(JournalforingSelector, (journalforing) => journalforing.data || {});
