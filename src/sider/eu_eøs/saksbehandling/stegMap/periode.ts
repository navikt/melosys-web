import Steg from "../../../../felleskomponenter/stegvelger/stegMotor/steg";
import { FANE_STATUS, STEG } from "../../../../felleskomponenter/stegvelger";
import VurderingPeriode, {
  LOVVALGSBESTEMMELSER_NORSK_LOVVALG,
} from "../../stegKomponenter/vurderingPeriode/vurderingPeriode";
import type { PropsLight } from "../../../../felleskomponenter/stegvelger/stegMotor/typer";
import { harPeriodeOgTrygdeavgiftSteg, NorskLovvalgPropsLight } from "../norskLovvalgFlyt";
import { skalVisePeriodeOgTrygdeavgiftForArtikkel12 } from "./artikkel12Flyt";
import { skalVisePeriodeOgTrygdeavgiftForArtikkel16 } from "./artikkel16Flyt";
import { VurderingPeriodeArtikkel16 } from "../../stegKomponenter/vurderingPeriode/vurderingPeriodeArtikkel16";

import MKV from "../../../../melosyskodeverk";
import { KTObject } from "@navikt/melosys-kodeverk";

// Spesifikke typer for Periode-steg
interface PeriodeRelevanteData {
  [key: string]: unknown; // Index signature for base class compatibility
  redigerbart: boolean;
  lovvalgsbestemmelseSomSkalVises?: string;
  lovvalgsbestemmelseSomSkalLagres?: string;
  valgbareLovvalgsbestemmelser?: KTObject[];
  låsLovvalgsbestemmelse: boolean;
  aktivtSteg: boolean;
}

interface PeriodeRelevantUI {
  [key: string]: unknown; // Index signature for base class compatibility
  stegErGyldig: boolean;
}

class Periode extends Steg {
  constructor(propsLight: PropsLight, stegPosisjon: number) {
    super(propsLight, stegPosisjon);

    const erNorskLovvalg = harPeriodeOgTrygdeavgiftSteg(propsLight as PropsLight & NorskLovvalgPropsLight);
    // Artikkel 12-bestemmelsen er valgt i vurderingssteget, og vises derfor bare som tekst her.
    const erArtikkel12 = skalVisePeriodeOgTrygdeavgiftForArtikkel12(propsLight);
    // Perioden kommer fra svaret på anmodningen, og bestemmelsen er artikkel 16.1 eller 18.1.
    const erArtikkel16 = skalVisePeriodeOgTrygdeavgiftForArtikkel16(propsLight);

    // I 11.3.b-flyten lagres 11.5 som 11.3a med tilleggsbestemmelse 11.5, så 11.3a vises som 11.5.
    const lovvalgsbestemmelseSomSkalVises =
      !erNorskLovvalg &&
      propsLight.lovvalgsbestemmelse ===
        MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A
        ? MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5
        : propsLight.lovvalgsbestemmelse;

    this.kriterier = [
      {
        exec: () => this._propsLight.lovvalgsbestemmelse != null,
        nesteSteg: STEG.VURDERING_TRYGDEAVGIFT,
      },
    ];

    this.id = STEG.VURDERING_PERIODE;
    this.tittel = "Periode";
    this.komponent = erArtikkel16 ? VurderingPeriodeArtikkel16 : VurderingPeriode;
    this.samleRelevanteData = (_propsLight: PropsLight): PeriodeRelevanteData => ({
      // Stegene før svaret er låst når anmodningen er sendt, men stegene etter svaret skal kunne redigeres.
      redigerbart: erArtikkel16 ? !!_propsLight.redigerbart : _propsLight.generiskStegRedigerbart,
      lovvalgsbestemmelseSomSkalVises,
      valgbareLovvalgsbestemmelser: erNorskLovvalg ? LOVVALGSBESTEMMELSER_NORSK_LOVVALG : undefined,
      låsLovvalgsbestemmelse: erArtikkel12 || erArtikkel16,
      aktivtSteg: _propsLight.aktivtSteg,
    });
    this.beregnRelevantUI = (): PeriodeRelevantUI => ({
      stegErGyldig: this._propsLight.lovvalgsbestemmelse != null,
    });

    this.handlers = {
      bekreftOgFortsett: propsLight.tilgjengeligeHandlers.bekreftOgFortsett,
      tilbake: propsLight.tilgjengeligeHandlers.tilbake,
      byggLovvalgsperioder: this._propsLight.tilgjengeligeHandlers.byggLovvalgsperioder,
      oppdaterData: (felt: string, verdi: unknown) =>
        this._propsLight.tilgjengeligeHandlers.oppdaterStegData(this.id!, felt, verdi),
      slettData: (data?: unknown) => this._propsLight.tilgjengeligeHandlers.slettStegData(this.id!, data),
    };
    this.status = FANE_STATUS.OK;
  }
}

export default Periode;
