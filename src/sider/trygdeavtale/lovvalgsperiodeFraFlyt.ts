import MKV from "../../melosyskodeverk";
import * as Api from "../../services/api";

const PERIODEFELTER = ["fomDato", "tomDato", "lovvalgsbestemmelse", "tilleggBestemmelse"] as const;

// De faste verdiene er de samme som overførResultat i melosys-api setter for Avtaleland.
export const lovvalgsperiodeFraFlyt = (
  resultat: Api.Trygdeavtale.Resultat,
  lagretLovvalgsperiode?: Api.Lovvalgsperioder.Lovvalgsperiode,
): Api.Lovvalgsperioder.Lovvalgsperiode => ({
  fomDato: resultat.lovvalgsperiodeFom ?? "",
  tomDato: resultat.lovvalgsperiodeTom ?? undefined,
  lovvalgsbestemmelse: resultat.bestemmelse,
  tilleggBestemmelse: resultat.tilleggsbestemmelse,
  lovvalgsland: MKV.Koder.landkoder.NO,
  innvilgelsesResultat: MKV.Koder.innvilgelsesResultat.INNVILGET,
  trygdeDekning: MKV.Koder.trygdedekninger.FULL_DEKNING_FTRL,
  medlemskapstype: MKV.Koder.medlemskapstyper.PLIKTIG,
  medlemskapsperiodeID: lagretLovvalgsperiode?.medlemskapsperiodeID,
});

export const erLovvalgsperiodeEndret = (
  lovvalgsperiode: Api.Lovvalgsperioder.Lovvalgsperiode,
  lagretLovvalgsperiode?: Api.Lovvalgsperioder.Lovvalgsperiode,
) => PERIODEFELTER.some((felt) => (lovvalgsperiode[felt] ?? null) !== (lagretLovvalgsperiode?.[felt] ?? null));
