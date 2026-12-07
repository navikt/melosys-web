import * as EKV from "eessi-kodeverk";

import MKV from "../../../../melosyskodeverk";
import Steg from "../../../../felleskomponenter/stegvelger/stegMotor/stegLegacy";
import { FANE_STATUS, STEG } from "../../../../felleskomponenter/stegvelger";
import VurderingVedtak from "../../stegKomponenter/vurderingVedtak/vurderingVedtak";

class GodkjennUtpekingNorge extends Steg {
  constructor(propsLight, stegPosisjon) {
    super(propsLight, stegPosisjon);

    this.kriterier = [];
    this.id = STEG.GODKJENN_UTPEKING_NORGE;
    this.tittel = "Vedtak";
    this.komponent = VurderingVedtak;
    this.samleRelevanteData = (_propsLight) => {
      const lagPdfDokumenterNorgeErUtpekt11_3_a = (skjemaverdier) => [
        {
          dokumentData: {
            produserbardokument: MKV.Koder.brev.produserbaredokumenter.INNVILGELSE_EFTA_STORBRITANNIA,
            mottaker: MKV.Koder.mottakerroller.BRUKER,
            fritekst: skjemaverdier.vedtaksbrevFritekst,
          },
        },
        {
          dokumentData: {
            produserbardokument: MKV.Koder.brev.produserbaredokumenter.ATTEST_A1,
            mottaker: MKV.Koder.mottakerroller.BRUKER,
          },
        },
        {
          sedType: EKV.Koder.sedtyper.A012,
          sedData: {
            fritekst: skjemaverdier.fritekstSed,
          },
        },
      ];

      const lagPdfDokumenterGodkjennUtpekingNorge = (skjemaverdier) => [
        {
          dokumentData: {
            produserbardokument: MKV.Koder.brev.produserbaredokumenter.INNVILGELSE_YRKESAKTIV_FLERE_LAND,
            mottaker: MKV.Koder.mottakerroller.BRUKER,
            fritekst: skjemaverdier.vedtaksbrevFritekst,
          },
        },
        {
          sedType: EKV.Koder.sedtyper.A012,
          sedData: {
            fritekst: skjemaverdier.fritekstSed,
          },
        },
      ];

      const lagPdfDokumenter =
        _propsLight.lovvalgsbestemmelse ===
        MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A
          ? lagPdfDokumenterNorgeErUtpekt11_3_a
          : lagPdfDokumenterGodkjennUtpekingNorge;

      return {
        redigerbart: _propsLight.generiskStegRedigerbart,
        lagPdfDokumenter,
        harFeilmeldinger: _propsLight.harFeilmeldinger,
      };
    };
    this.beregnRelevantUI = (_propsLight) => {
      const harAvklaring = true;

      return {
        harAvklaring,
      };
    };
    this.handlers = {
      tilbake: propsLight.tilgjengeligeHandlers.tilbake,
      validerMottatteOpplysninger: propsLight.tilgjengeligeHandlers.validerMottatteOpplysninger,
    };
    this._status = FANE_STATUS.OK;
  }
}

export default GodkjennUtpekingNorge;
