import moment from "moment";
import { useSelector } from "react-redux";

import MKV from "../../../../melosyskodeverk";
import { STEG } from "../../../../felleskomponenter/stegvelger";
import { FLYT_PRODUKSJON_DATO_EØS_13_X } from "../../../../utils/dato";
import { useFeatureToggle } from "../../../../featuretoggle";
import { MELOSYS_ARTIKKEL_13_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { redigerbartSelectors } from "../../../../ducks/redigerbart";

interface Artikkel13FlytGrunnlag {
  artikkel13ForskuddsfaktureringToggleEnabled?: boolean;
  generiskStegRedigerbart?: boolean;
  erSoknadArbeidFlereLand?: boolean;
  lovvalgsbestemmelse?: string;
  oppsummering?: { behandlingsstatus?: { kode?: string }; endretDato?: string };
}

const BESTEMMELSER = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;

const VEDTAKSSTEG_FOR_ARTIKKEL_13: Record<string, string> = {
  [BESTEMMELSER.FO_883_2004_ART13_1A]: STEG.ARTIKKEL_13_1_A_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_1B1]: STEG.ARTIKKEL_13_1_B_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_1B2]: STEG.ARTIKKEL_13_1_B_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_1B3]: STEG.ARTIKKEL_13_1_B_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_1B4]: STEG.ARTIKKEL_13_1_B_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_2A]: STEG.ARTIKKEL_13_2_A_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_2B]: STEG.ARTIKKEL_13_2_B_NORGE,
  [BESTEMMELSER.FO_883_2004_ART13_3]: STEG.ARTIKKEL_13_3_VEDTAK,
  [BESTEMMELSER.FO_883_2004_ART13_4]: STEG.ARTIKKEL_13_4_VEDTAK,
};

const { AVSLUTTET, MIDLERTIDIG_LOVVALGSBESLUTNING, IVERKSETTER_VEDTAK } = MKV.Koder.behandlinger.behandlingsstatus;

// Artikkel 13-vedtak er foreløpige: behandlingen står som midlertidig lovvalgsbeslutning til den avsluttes automatisk.
const STATUSER_ETTER_VEDTAK = [AVSLUTTET, MIDLERTIDIG_LOVVALGSBESLUTNING, IVERKSETTER_VEDTAK];

const erVedtakFattetFørEndringen = ({ oppsummering }: Artikkel13FlytGrunnlag) =>
  STATUSER_ETTER_VEDTAK.includes(oppsummering?.behandlingsstatus?.kode) &&
  moment(oppsummering?.endretDato).isBefore(FLYT_PRODUKSJON_DATO_EØS_13_X);

export const skalVisePeriodeOgTrygdeavgiftForArtikkel13 = (grunnlag: Artikkel13FlytGrunnlag): boolean =>
  !!grunnlag.artikkel13ForskuddsfaktureringToggleEnabled &&
  !(!grunnlag.generiskStegRedigerbart && erVedtakFattetFørEndringen(grunnlag));

export const useVisPeriodeOgTrygdeavgiftForArtikkel13 = (): boolean => {
  const artikkel13ForskuddsfaktureringToggleEnabled = useFeatureToggle(MELOSYS_ARTIKKEL_13_FORSKUDDSFAKTURERING);
  const generiskStegRedigerbart = useSelector(redigerbartSelectors.GeneriskStegRedigerbartSelector);
  const oppsummering = useSelector(behandlingerSelectors.OppsummeringSelector);
  return skalVisePeriodeOgTrygdeavgiftForArtikkel13({
    artikkel13ForskuddsfaktureringToggleEnabled,
    generiskStegRedigerbart,
    oppsummering,
  });
};

export const nesteStegVedNorskLovvalgArtikkel13 = (grunnlag: Artikkel13FlytGrunnlag, vedtakssteg: string): string =>
  skalVisePeriodeOgTrygdeavgiftForArtikkel13(grunnlag) ? STEG.VURDERING_PERIODE : vedtakssteg;

export const finnVedtaksstegEtterTrygdeavgift = ({
  erSoknadArbeidFlereLand,
  lovvalgsbestemmelse,
}: Artikkel13FlytGrunnlag): string =>
  (erSoknadArbeidFlereLand && lovvalgsbestemmelse && VEDTAKSSTEG_FOR_ARTIKKEL_13[lovvalgsbestemmelse]) ||
  STEG.ARBEID_TJENESTEPERSON_ELLER_FLY_VEDTAK;
