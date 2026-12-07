import moment from "moment";
import { useSelector } from "react-redux";

import MKV from "../../../melosyskodeverk";
import { STEG } from "../../../felleskomponenter/stegvelger";
import { FLYT_PRODUKSJON_DATO_NORGE_UTPEKT } from "../../../utils/dato";
import { useFeatureToggle } from "../../../featuretoggle";
import { MELOSYS_NORGE_UTPEKT_FORSKUDDSFAKTURERING } from "../../../featuretoggle/toggleNavn";
import { behandlingerSelectors } from "../../../ducks/behandlinger";
import { redigerbartSelectors } from "../../../ducks/redigerbart";
import { lovvalgsperioderSelectors } from "../../../ducks/lovvalgsperioder";

interface NorgeUtpektFlytGrunnlag {
  featureToggles?: Record<string, boolean>;
  generiskStegRedigerbart?: boolean;
  behandlingstema?: { kode?: string };
  oppsummering?: { behandlingsstatus?: { kode?: string }; endretDato?: string };
}

const { BESLUTNING_LOVVALG_NORGE } = MKV.Koder.behandlinger.behandlingstema;
const { AVSLUTTET, MIDLERTIDIG_LOVVALGSBESLUTNING, IVERKSETTER_VEDTAK } = MKV.Koder.behandlinger.behandlingsstatus;

// Godkjent utpeking etter artikkel 13 gir en midlertidig lovvalgsbeslutning, de andre bestemmelsene avslutter behandlingen.
const STATUSER_ETTER_VEDTAK = [AVSLUTTET, MIDLERTIDIG_LOVVALGSBESLUTNING, IVERKSETTER_VEDTAK];

const erVedtakFattetFørEndringen = ({ oppsummering }: NorgeUtpektFlytGrunnlag) =>
  STATUSER_ETTER_VEDTAK.includes(oppsummering?.behandlingsstatus?.kode) &&
  moment(oppsummering?.endretDato).isBefore(FLYT_PRODUKSJON_DATO_NORGE_UTPEKT);

const erNorgeUtpektMedForskuddsfakturering = ({
  toggleEnabled,
  generiskStegRedigerbart,
  behandlingstema,
  oppsummering,
}: {
  toggleEnabled: boolean;
  generiskStegRedigerbart?: boolean;
  behandlingstema?: string;
  oppsummering?: NorgeUtpektFlytGrunnlag["oppsummering"];
}): boolean =>
  toggleEnabled &&
  behandlingstema === BESLUTNING_LOVVALG_NORGE &&
  !(!generiskStegRedigerbart && erVedtakFattetFørEndringen({ oppsummering }));

/** Gjelder godkjent utpeking av Norge. Vedtak fattet før endringen vises uten trygdeavgiftssteg. */
export const skalViseTrygdeavgiftForNorgeUtpekt = (grunnlag: NorgeUtpektFlytGrunnlag): boolean =>
  erNorgeUtpektMedForskuddsfakturering({
    toggleEnabled: !!grunnlag.featureToggles?.[MELOSYS_NORGE_UTPEKT_FORSKUDDSFAKTURERING],
    generiskStegRedigerbart: grunnlag.generiskStegRedigerbart,
    behandlingstema: grunnlag.behandlingstema?.kode,
    oppsummering: grunnlag.oppsummering,
  });

export const nesteStegVedGodkjentUtpekingAvNorge = (grunnlag: NorgeUtpektFlytGrunnlag): string =>
  skalViseTrygdeavgiftForNorgeUtpekt(grunnlag) ? STEG.VURDERING_TRYGDEAVGIFT : STEG.GODKJENN_UTPEKING_NORGE;

/** Brukes utenfor stegvelgeren. Lovvalgsland NO skiller godkjent utpeking fra avvist, som ikke har lovvalgsperiode. */
export const useVisFakturainformasjonForNorgeUtpekt = (): boolean => {
  const toggleEnabled = useFeatureToggle(MELOSYS_NORGE_UTPEKT_FORSKUDDSFAKTURERING);
  const generiskStegRedigerbart = useSelector(redigerbartSelectors.GeneriskStegRedigerbartSelector);
  const oppsummering = useSelector(behandlingerSelectors.OppsummeringSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const lovvalgsland = useSelector(lovvalgsperioderSelectors.LovvalgslandSelector);
  return (
    lovvalgsland === MKV.Koder.landkoder.NO &&
    erNorgeUtpektMedForskuddsfakturering({
      toggleEnabled: !!toggleEnabled,
      generiskStegRedigerbart,
      behandlingstema,
      oppsummering,
    })
  );
};
