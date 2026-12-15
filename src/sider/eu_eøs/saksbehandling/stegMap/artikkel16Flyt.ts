import { useSelector } from "react-redux";

import MKV from "../../../../melosyskodeverk";
import { STEG } from "../../../../felleskomponenter/stegvelger";
import { anmodningsperioderSelectors } from "../../../../ducks/anmodningsperioder";
import { anmodningsperiodesvarSelectors } from "../../../../ducks/anmodningsperiodesvar";

interface Artikkel16FlytGrunnlag {
  generiskStegRedigerbart?: boolean;
  anmodningsperioder?: { skalBeregneTrygdeavgift?: boolean | null }[];
  anmodningsperiodesvar?: { anmodningsperiodeSvarType?: string | null };
  anmodningsperiodesvarForm?: { anmodningsperiodeSvarType?: string | null };
}

const { INNVILGELSE, DELVIS_INNVILGELSE } = MKV.Koder.anmodningsperiodesvartyper;

const erArtikkel16MedForskuddsfakturering = (
  skalBeregneTrygdeavgift?: boolean | null,
  anmodningsperiodeSvarType?: string | null,
): boolean =>
  skalBeregneTrygdeavgift === true &&
  !!anmodningsperiodeSvarType &&
  [INNVILGELSE, DELVIS_INNVILGELSE].includes(anmodningsperiodeSvarType);

/**
 * Gjelder anmodning om unntak etter artikkel 16.1, eller Storbritannia-konvensjonen artikkel 18.1, der saksbehandler
 * har valgt at trygdeavgift skal beregnes. Valget lagres bare når togglen er på ved anmodningen, og backend bruker det
 * lagrede valget til å avgjøre manuell behandling av svaret. Steget følger derfor valget, ikke togglen.
 */
export const skalViseTrygdeavgiftForArtikkel16 = (grunnlag: Artikkel16FlytGrunnlag): boolean =>
  erArtikkel16MedForskuddsfakturering(
    grunnlag.anmodningsperioder?.[0]?.skalBeregneTrygdeavgift,
    grunnlag.anmodningsperiodesvarForm?.anmodningsperiodeSvarType ??
      grunnlag.anmodningsperiodesvar?.anmodningsperiodeSvarType,
  );

// Perioden settes i svarsteget, så det trengs ikke eget periodesteg.
export const nesteStegEtterSvarArtikkel16 = (grunnlag: Artikkel16FlytGrunnlag): string =>
  skalViseTrygdeavgiftForArtikkel16(grunnlag) ? STEG.VURDERING_TRYGDEAVGIFT : STEG.ARTIKKEL_16_VEDTAK;

/** Brukes utenfor stegvelgeren. */
export const useVisTrygdeavgiftForArtikkel16 = (): boolean => {
  const anmodningsperiode = useSelector(anmodningsperioderSelectors.AnmodningsperiodeSelector);
  const anmodningsperiodeSvarType = useSelector(anmodningsperiodesvarSelectors.AnmodningsperiodeSvarTypeSelector);
  return erArtikkel16MedForskuddsfakturering(anmodningsperiode.skalBeregneTrygdeavgift, anmodningsperiodeSvarType);
};
