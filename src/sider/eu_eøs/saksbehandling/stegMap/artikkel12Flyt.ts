import moment from "moment";
import { useSelector } from "react-redux";

import MKV from "../../../../melosyskodeverk";
import { STEG } from "../../../../felleskomponenter/stegvelger";
import { FLYT_PRODUKSJON_DATO_EØS_12_X } from "../../../../utils/dato";
import { useFeatureToggle } from "../../../../featuretoggle";
import { MELOSYS_ARTIKKEL_12_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { redigerbartSelectors } from "../../../../ducks/redigerbart";
import { lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";

interface Artikkel12FlytGrunnlag {
  featureToggles?: Record<string, boolean>;
  generiskStegRedigerbart?: boolean;
  behandlingstema?: { kode?: string };
  lovvalgsbestemmelse?: string;
  utsendingsvilkår?: { oppfylt?: boolean | null };
  oppsummering?: { behandlingsstatus?: { kode?: string }; endretDato?: string };
}

const { FO_883_2004_ART12_1, FO_883_2004_ART12_2 } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;
const { KONV_EFTA_STORBRITANNIA_ART14_1, KONV_EFTA_STORBRITANNIA_ART14_2 } =
  MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia;
const { UTSENDT_ARBEIDSTAKER, UTSENDT_SELVSTENDIG } = MKV.Koder.behandlinger.behandlingstema;
const { AVSLUTTET, IVERKSETTER_VEDTAK } = MKV.Koder.behandlinger.behandlingsstatus;

export const UTSENDING_BESTEMMELSER_MED_FORSKUDDSFAKTURERING: string[] = [
  FO_883_2004_ART12_1,
  FO_883_2004_ART12_2,
  KONV_EFTA_STORBRITANNIA_ART14_1,
  KONV_EFTA_STORBRITANNIA_ART14_2,
];

const erVedtakFattetFørEndringen = ({ oppsummering }: Artikkel12FlytGrunnlag) =>
  [AVSLUTTET, IVERKSETTER_VEDTAK].includes(oppsummering?.behandlingsstatus?.kode) &&
  moment(oppsummering?.endretDato).isBefore(FLYT_PRODUKSJON_DATO_EØS_12_X);

const erArtikkel12MedForskuddsfakturering = ({
  toggleEnabled,
  generiskStegRedigerbart,
  behandlingstema,
  lovvalgsbestemmelse,
  oppsummering,
}: {
  toggleEnabled: boolean;
  generiskStegRedigerbart?: boolean;
  behandlingstema?: string;
  lovvalgsbestemmelse?: string;
  oppsummering?: Artikkel12FlytGrunnlag["oppsummering"];
}): boolean =>
  toggleEnabled &&
  [UTSENDT_ARBEIDSTAKER, UTSENDT_SELVSTENDIG].includes(behandlingstema) &&
  !!lovvalgsbestemmelse &&
  UTSENDING_BESTEMMELSER_MED_FORSKUDDSFAKTURERING.includes(lovvalgsbestemmelse) &&
  !(!generiskStegRedigerbart && erVedtakFattetFørEndringen({ oppsummering }));

/**
 * Gjelder innvilgelse etter artikkel 12.1 eller 12.2, eller Storbritannia-konvensjonen artikkel 14.1 eller 14.2.
 * Anmodning om unntak og sokkel/skip etter konvensjonen (artikkel 16.1 og 16.3) har gammel flyt.
 */
export const skalVisePeriodeOgTrygdeavgiftForArtikkel12 = (grunnlag: Artikkel12FlytGrunnlag): boolean =>
  grunnlag.utsendingsvilkår?.oppfylt === true &&
  erArtikkel12MedForskuddsfakturering({
    toggleEnabled: !!grunnlag.featureToggles?.[MELOSYS_ARTIKKEL_12_FORSKUDDSFAKTURERING],
    generiskStegRedigerbart: grunnlag.generiskStegRedigerbart,
    behandlingstema: grunnlag.behandlingstema?.kode,
    lovvalgsbestemmelse: grunnlag.lovvalgsbestemmelse,
    oppsummering: grunnlag.oppsummering,
  });

export const nesteStegVedInnvilgelseArtikkel12 = (grunnlag: Artikkel12FlytGrunnlag): string =>
  skalVisePeriodeOgTrygdeavgiftForArtikkel12(grunnlag) ? STEG.VURDERING_PERIODE : STEG.VEDTAK;

/** Brukes utenfor stegvelgeren. Lovvalgsland NO skiller innvilgelse fra avslag, som også har en art. 12-bestemmelse. */
export const useVisFakturainformasjonForArtikkel12 = (): boolean => {
  const toggleEnabled = useFeatureToggle(MELOSYS_ARTIKKEL_12_FORSKUDDSFAKTURERING);
  const generiskStegRedigerbart = useSelector(redigerbartSelectors.GeneriskStegRedigerbartSelector);
  const oppsummering = useSelector(behandlingerSelectors.OppsummeringSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const lovvalgsbestemmelse = useSelector(lovvalgsperioderSelectors.LovvalgBestemmelseSelector);
  const lovvalgsland = useSelector(lovvalgsperioderSelectors.LovvalgslandSelector);
  return (
    lovvalgsland === MKV.Koder.landkoder.NO &&
    erArtikkel12MedForskuddsfakturering({
      toggleEnabled: !!toggleEnabled,
      generiskStegRedigerbart,
      behandlingstema,
      lovvalgsbestemmelse,
      oppsummering,
    })
  );
};
