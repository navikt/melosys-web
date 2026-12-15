import { useSelector } from "react-redux";

import MKV from "../../../../melosyskodeverk";
import { STEG } from "../../../../felleskomponenter/stegvelger";
import { useFeatureToggle } from "../../../../featuretoggle";
import { MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import { anmodningsperioderSelectors } from "../../../../ducks/anmodningsperioder";
import { anmodningsperiodesvarSelectors } from "../../../../ducks/anmodningsperiodesvar";

interface Artikkel16FlytGrunnlag {
  featureToggles?: Record<string, boolean>;
  generiskStegRedigerbart?: boolean;
  anmodningsperioder?: { skalBeregneTrygdeavgift?: boolean | null }[];
  anmodningsperiodesvar?: { anmodningsperiodeSvarType?: string | null };
  anmodningsperiodesvarForm?: { anmodningsperiodeSvarType?: string | null };
}

const { INNVILGELSE, DELVIS_INNVILGELSE } = MKV.Koder.anmodningsperiodesvartyper;

const erArtikkel16MedForskuddsfakturering = ({
  toggleEnabled,
  skalBeregneTrygdeavgift,
  anmodningsperiodeSvarType,
}: {
  toggleEnabled: boolean;
  skalBeregneTrygdeavgift?: boolean | null;
  anmodningsperiodeSvarType?: string | null;
}): boolean =>
  toggleEnabled &&
  skalBeregneTrygdeavgift === true &&
  !!anmodningsperiodeSvarType &&
  [INNVILGELSE, DELVIS_INNVILGELSE].includes(anmodningsperiodeSvarType);

/**
 * Gjelder anmodning om unntak etter artikkel 16.1, eller Storbritannia-konvensjonen artikkel 18.1, der saksbehandler
 * har valgt at trygdeavgift skal beregnes. Vedtak fattet uten valget har ikke valget lagret, og vises med gammel flyt.
 */
export const skalViseTrygdeavgiftForArtikkel16 = (grunnlag: Artikkel16FlytGrunnlag): boolean =>
  erArtikkel16MedForskuddsfakturering({
    toggleEnabled: !!grunnlag.featureToggles?.[MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING],
    skalBeregneTrygdeavgift: grunnlag.anmodningsperioder?.[0]?.skalBeregneTrygdeavgift,
    anmodningsperiodeSvarType:
      grunnlag.anmodningsperiodesvarForm?.anmodningsperiodeSvarType ??
      grunnlag.anmodningsperiodesvar?.anmodningsperiodeSvarType,
  });

// Perioden settes i svarsteget, så det trengs ikke eget periodesteg.
export const nesteStegEtterSvarArtikkel16 = (grunnlag: Artikkel16FlytGrunnlag): string =>
  skalViseTrygdeavgiftForArtikkel16(grunnlag) ? STEG.VURDERING_TRYGDEAVGIFT : STEG.ARTIKKEL_16_VEDTAK;

/** Brukes utenfor stegvelgeren. */
export const useVisTrygdeavgiftForArtikkel16 = (): boolean => {
  const toggleEnabled = useFeatureToggle(MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING);
  const anmodningsperiode = useSelector(anmodningsperioderSelectors.AnmodningsperiodeSelector);
  const anmodningsperiodeSvarType = useSelector(anmodningsperiodesvarSelectors.AnmodningsperiodeSvarTypeSelector);
  return erArtikkel16MedForskuddsfakturering({
    toggleEnabled: !!toggleEnabled,
    skalBeregneTrygdeavgift: anmodningsperiode.skalBeregneTrygdeavgift,
    anmodningsperiodeSvarType,
  });
};
