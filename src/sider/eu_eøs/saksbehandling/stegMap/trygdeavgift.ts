import Steg from "../../../../felleskomponenter/stegvelger/stegMotor/steg";
import { FANE_STATUS, STEG } from "../../../../felleskomponenter/stegvelger";
import { VurderingTrygdeavgift } from "../../../trygdeavgift/lovvalgsperiode/vurderingTrygdeavgift";
import type { PropsLight } from "../../../../felleskomponenter/stegvelger/stegMotor/typer";
import { finnVedtaksstegEtterTrygdeavgift } from "./artikkel13Flyt";
import { skalVisePeriodeOgTrygdeavgiftForArtikkel12 } from "./artikkel12Flyt";
import { skalVisePeriodeOgTrygdeavgiftForArtikkel16 } from "./artikkel16Flyt";
import { TrygdeavgiftIkkeFastsatt } from "../../stegKomponenter/trygdeavgiftIkkeFastsatt/trygdeavgiftIkkeFastsatt";
import {
  erAvsluttetFørForskuddsfakturering,
  harPeriodeOgTrygdeavgiftSteg,
  NorskLovvalgPropsLight,
} from "../norskLovvalgFlyt";

// Spesifikke typer for Trygdeavgift-steg
interface TrygdeavgiftRelevanteData {
  [key: string]: unknown; // Index signature for base class compatibility
  behandlingID?: string;
  redigerbart: boolean;
}

interface TrygdeavgiftRelevantUI {
  [key: string]: unknown; // Index signature for base class compatibility
  stegErGyldig: boolean;
}

let stegErGyldigState = false;

class Trygdeavgift extends Steg {
  constructor(propsLight: PropsLight, stegPosisjon: number) {
    super(propsLight, stegPosisjon);

    const norskLovvalgPropsLight = propsLight as PropsLight & NorskLovvalgPropsLight;
    const harNorskLovvalgSteg = harPeriodeOgTrygdeavgiftSteg(norskLovvalgPropsLight);
    // Trygdeavgift ble ikke fastsatt i Melosys for disse, så steget har ingen skjema som kan bli gyldig.
    const erTrygdeavgiftIkkeFastsatt =
      harNorskLovvalgSteg && erAvsluttetFørForskuddsfakturering(norskLovvalgPropsLight);

    const finnNesteSteg = () => {
      if (skalVisePeriodeOgTrygdeavgiftForArtikkel16(propsLight)) return STEG.ARTIKKEL_16_VEDTAK;
      if (harNorskLovvalgSteg || skalVisePeriodeOgTrygdeavgiftForArtikkel12(propsLight)) return STEG.VEDTAK;
      return finnVedtaksstegEtterTrygdeavgift(propsLight);
    };

    this.kriterier = [
      {
        exec: () => erTrygdeavgiftIkkeFastsatt || stegErGyldigState,
        nesteSteg: finnNesteSteg(),
      },
    ];

    this.id = STEG.VURDERING_TRYGDEAVGIFT;
    this.tittel = "Trygdeavgift";
    this.komponent = erTrygdeavgiftIkkeFastsatt ? TrygdeavgiftIkkeFastsatt : VurderingTrygdeavgift;

    this.samleRelevanteData = (_propsLight: PropsLight): TrygdeavgiftRelevanteData => ({
      behandlingID: _propsLight.behandlingID,
      redigerbart: _propsLight.generiskStegRedigerbart,
    });

    this.beregnRelevantUI = (): TrygdeavgiftRelevantUI => ({
      stegErGyldig: erTrygdeavgiftIkkeFastsatt || stegErGyldigState,
    });

    this.handlers = {
      bekreft: propsLight.tilgjengeligeHandlers.bekreftOgFortsett,
      tilbake: propsLight.tilgjengeligeHandlers.tilbake,
      oppdaterData: (felt: string, verdi: unknown) =>
        this._propsLight.tilgjengeligeHandlers.oppdaterStegData(this.id!, felt, verdi),
      slettData: (data?: unknown) => this._propsLight.tilgjengeligeHandlers.slettStegData(this.id!, data),
      oppdaterStatus: (isValid: boolean) => {
        stegErGyldigState = isValid;
        this._propsLight.tilgjengeligeHandlers.oppdater();
      },
    };

    this.status = FANE_STATUS.OK;
  }
}

export default Trygdeavgift;
