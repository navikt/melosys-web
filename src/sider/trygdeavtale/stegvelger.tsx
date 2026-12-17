import { Component } from "react";
import { RootState } from "AppTypes";
import { connect, ConnectedProps } from "react-redux";
import { ThunkDispatch } from "redux-thunk";
import { Action } from "redux";

import MKV from "../../melosyskodeverk";
import * as Api from "../../services/api";
import * as Utils from "../../utils";
import * as Steg from "./stegKomponenter";

import StegLinje from "../../felleskomponenter/stegLinje";
import StegFane from "../../felleskomponenter/stegFane";
import { FANE_STATUS } from "../../felleskomponenter/stegvelger";
import MottatteOpplysningerFeilmeldinger from "../../felleskomponenter/mottatteOpplysningerFeilmeldinger";
import {
  Innsynsmelding,
  LovvalgsperiodeIkkeLagretMelding,
  NyVurderingMelding,
} from "../../felleskomponenter/alertmeldinger";
import { Feilmeldinger } from "../../felleskomponenter/feilmeldinger";

import { mottatteOpplysningerSelectors } from "../../ducks/mottatteOpplysninger";
import { datalastingOperations } from "../../ducks/datalasting";
import { behandlingerSelectors } from "../../ducks/behandlinger";
import { vedtakOperations } from "../../ducks/vedtak";
import { formSelectors } from "../../ducks/form";
import { soknadsverdier } from "../../ducks/menypanel/soknadsbilde";
import { redigerbartSelectors } from "../../ducks/redigerbart";
import {
  lovvalgsperioderOperations,
  lovvalgsperioderSelectors,
  lovvalgsperioderTypes,
} from "../../ducks/lovvalgsperioder";
import { erLovvalgsperiodeEndret, lovvalgsperiodeFraFlyt } from "./lovvalgsperiodeFraFlyt";
import { StegNavn } from "../../kodeverk/koder";
import { STATUS } from "../../services";
import { TrygdeavgiftIkkeFastsatt } from "../eu_eøs/stegKomponenter/trygdeavgiftIkkeFastsatt/trygdeavgiftIkkeFastsatt";
import { erAvsluttetFørForskuddsfaktureringAvtaleland } from "./avsluttetFørForskuddsfaktureringAvtaleland";

import "./stegvelger.less";
import { modalerSelectors } from "../../ducks/modaler";
import { get as getValueAtPath } from "lodash";

export enum StegStatus {
  FERDIG = "FERDIG",
  IKKE_FERDIG = "IKKE_FERDIG",
}

interface AktueltSteg {
  id: any;
  tittel: string;
  stegPosisjon: number;
  aktivtSteg?: boolean;
  vedtakSteg?: boolean;
  komponent: any;
  status: string;
  data?: object;
  handlers?: object;
}

const stegMap = {
  INNGANG: { tittel: "Inngang", komponent: Steg.VurderingInngang },
  AVKLAR_VIRKSOMHET: { tittel: "Virksomhet", komponent: Steg.VurderingAvklarVirksomhet },
  BESTEMMELSE: { tittel: "Bestemmelse", komponent: Steg.VurderingBestemmelse },
  TRYGDEAVGIFT: { tittel: "Trygdeavgift", komponent: Steg.VurderingTrygdeavgift },
  FAMILIE: { tittel: "Familie", komponent: Steg.VurderingFamilie },
  VEDTAK: { tittel: "Vedtak", komponent: Steg.VurderingVedtak },
};

const mapStateToProps = (state: RootState) => ({
  behandlingID: behandlingerSelectors.BehandlingIDSelector(state),
  behandlingstype: behandlingerSelectors.BehandlingstypeKodeSelector(state),
  mottatteOpplysninger: mottatteOpplysningerSelectors.MottatteOpplysningerDataSelector(state),
  mottatteOpplysningerFeilmeldinger: formSelectors.SoknadsbildeErrorsSelector(state),
  soknadFormValues: soknadsverdier(state),
  redigerbart: redigerbartSelectors.RedigerbartSelector(state),
  behandlingUnderOppfriskning: modalerSelectors.BehandlingUnderOppfriskningSelector(state),
  lovvalgsperioder: lovvalgsperioderSelectors.LovvalgsperioderSelector(state),
  lovvalgsperioderStatus: lovvalgsperioderSelectors.LovvalgsperioderStatusSelector(state),
  oppsummering: behandlingerSelectors.OppsummeringSelector(state),
});

const mapDispatchToProps = (dispatch: ThunkDispatch<RootState, unknown, Action>) => ({
  lagreAllData: () => dispatch(datalastingOperations.lagreAllData()),
  fattVedtak: (behandlingID: number, body: Api.Saksflyt.Vedtak.FattVedtakTrygdeavtaleReqDto) =>
    dispatch(vedtakOperations.fatt(behandlingID, body)),
  lagreLovvalgsperioder: (behandlingID: number, lovvalgsperioder: Api.Lovvalgsperioder.Lovvalgsperiode[]) =>
    dispatch(lovvalgsperioderOperations.send(behandlingID, lovvalgsperioder)),
  hentLovvalgsperioder: (behandlingID: number) => dispatch(lovvalgsperioderOperations.hent(behandlingID)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

type PropsFromRedux = ConnectedProps<typeof connector>;

interface State {
  aktivtStegIndex: number;
  aktuelleSteg: AktueltSteg[];
  visMottatteOpplysningerFeilmeldinger: boolean;
  endreFokus: boolean;
  flyt?: Api.Trygdeavtale.FlytResDto;
  lagringAvLovvalgsperiodeFeilet: boolean;
  inngangErEndret: boolean;
}

class Stegvelger extends Component<PropsFromRedux, State> {
  static harEndringer = (propsObject: any, prevPropsObject: any, path: string) => {
    const propsValue = getValueAtPath(propsObject, path);
    const prevPropsValue = getValueAtPath(prevPropsObject, path);
    return propsValue && prevPropsValue && !Utils._isEqual(propsValue, prevPropsValue);
  };

  constructor(props: PropsFromRedux) {
    super(props);
    this.state = {
      aktivtStegIndex: 0,
      aktuelleSteg: [],
      visMottatteOpplysningerFeilmeldinger: false,
      endreFokus: false,
      lagringAvLovvalgsperiodeFeilet: false,
      inngangErEndret: false,
    };
  }

  componentDidMount() {
    this.hentFlytOgOppdaterAktuelleSteg();
  }

  componentWillUnmount() {
    this.debouncedOppdaterFlyt.cancel();
    this.debouncedOppdaterSteg.cancel();
  }

  componentDidUpdate(prevProps: Readonly<PropsFromRedux>, prevState: Readonly<State>) {
    const { behandlingUnderOppfriskning, lovvalgsperioderStatus, soknadFormValues } = this.props;
    const soknadValues = soknadFormValues;
    const prevSoknadValues = prevProps.soknadFormValues;

    if (
      Stegvelger.harEndringer(soknadValues, prevSoknadValues, "juridiskArbeidsgiverNorge.ekstraArbeidsgivere") ||
      Stegvelger.harEndringer(soknadValues, prevSoknadValues, "selvstendigForetak") ||
      Stegvelger.harEndringer(soknadValues, prevSoknadValues, "arbeidsforholdUtland") ||
      Stegvelger.harEndringer(soknadValues, prevSoknadValues, "selvstendigNaeringsvirksomhetUtland") ||
      Stegvelger.harEndringer(soknadValues, prevSoknadValues, "medfolgendeBarn") ||
      Stegvelger.harEndringer(soknadValues, prevSoknadValues, "medfolgendeEktefelleSamboer")
    ) {
      this.debouncedOppdaterSteg();
    }

    if (prevProps.behandlingUnderOppfriskning && !behandlingUnderOppfriskning) {
      this.oppfriskFlyt();
    }

    // Et flytsvar kan komme mens lovvalgsperiodene hentes, for eksempel når vedtakssteget henter dem på nytt. Da
    // sammenlignes det på nytt når de er hentet.
    const lovvalgsperioderErHentet =
      lovvalgsperioderStatus === STATUS.OK && prevProps.lovvalgsperioderStatus !== STATUS.OK;
    if (this.state.flyt !== prevState.flyt || lovvalgsperioderErHentet) {
      this.køLagringAvLovvalgsperiode();
    }

    const lagretStatusErEndret =
      this.state.flyt?.resultat.erTrygdeavgiftGyldig !== prevState.flyt?.resultat.erTrygdeavgiftGyldig;
    const lagringsfeilErEndret = this.state.lagringAvLovvalgsperiodeFeilet !== prevState.lagringAvLovvalgsperiodeFeilet;
    if (this.state.aktivtStegIndex !== prevState.aktivtStegIndex || lagretStatusErEndret || lagringsfeilErEndret) {
      this.sendTrygdeavgiftStatus();
    }

    const { endreFokus, aktuelleSteg, aktivtStegIndex } = this.state;
    if (endreFokus) {
      const aktueltStegId = aktuelleSteg[aktivtStegIndex].id;
      Utils.navigasjon.flyttFokusTilHtmlElementFraId(aktueltStegId);
      this.setState({ endreFokus: false });
    }
  }

  hentFlytOgOppdaterAktuelleSteg = () => {
    const { behandlingID } = this.props;
    Api.Trygdeavtale.hentFlyt(behandlingID).then((response) =>
      this.setState({ flyt: response, aktuelleSteg: this.mapFlytResDtoOmTilAktuelleSteg(response) }),
    );
  };

  oppfriskFlyt = () => {
    const { behandlingID } = this.props;
    Api.Trygdeavtale.oppfriskFlyt(behandlingID).then((response) => {
      const nyeSteg = this.mapFlytResDtoOmTilAktuelleSteg(response);
      this.setState({ flyt: response, aktuelleSteg: nyeSteg });
      this.oppdaterAktivtSteg(nyeSteg.length - 1);
    });
  };

  oppdaterFlyt = (resultat: Api.Trygdeavtale.Resultat, callBack?: () => void) => {
    const { behandlingID } = this.props;
    // Etter en feilet lagring er trygdeavgiftssteget ugyldig, også når et annet steg sender svaret sitt.
    const body = this.state.lagringAvLovvalgsperiodeFeilet ? { ...resultat, erTrygdeavgiftGyldig: false } : resultat;
    Api.Trygdeavtale.sendFlyt(behandlingID, body).then((response) => {
      this.setState({ flyt: response, aktuelleSteg: this.mapFlytResDtoOmTilAktuelleSteg(response) });
      if (callBack) callBack();
    });
  };

  lagringskø: Promise<void> = Promise.resolve();

  // Lagringene legges i kø, så to lagringer aldri sender kall samtidig, som i FTRL.
  køLagringAvLovvalgsperiode = () => {
    this.lagringskø = this.lagringskø.catch(() => undefined).then(this.lagreLovvalgsperiodeHvisEndret);
  };

  lagreLovvalgsperiodeHvisEndret = async () => {
    const {
      behandlingID,
      redigerbart,
      lovvalgsperioder,
      lovvalgsperioderStatus,
      lagreLovvalgsperioder,
      hentLovvalgsperioder,
    } = this.props;
    const { flyt, lagringAvLovvalgsperiodeFeilet } = this.state;
    if (!redigerbart || !flyt?.steg.some((steg) => steg.navn === StegNavn.TRYGDEAVGIFT)) return;
    // Sammenligningen trenger perioden og MEDL-koblingen fra melosys-api. Etter en feilet lagring eller henting leses
    // de på nytt, og sammenligningen kjører når de er hentet.
    if (lovvalgsperioderStatus === STATUS.ERROR) {
      await hentLovvalgsperioder(behandlingID);
      return;
    }
    if (lovvalgsperioderStatus !== STATUS.OK) return;

    const lagretLovvalgsperiode = lovvalgsperioder[0];
    const lovvalgsperiode = lovvalgsperiodeFraFlyt(flyt.resultat, lagretLovvalgsperiode);
    if (!erLovvalgsperiodeEndret(lovvalgsperiode, lagretLovvalgsperiode)) {
      if (lagringAvLovvalgsperiodeFeilet) this.setState({ lagringAvLovvalgsperiodeFeilet: false });
      return;
    }

    const svar = await lagreLovvalgsperioder(behandlingID, [lovvalgsperiode]);
    const lagringFeilet = svar.type === lovvalgsperioderTypes.FEILET;
    const hentingFeilet =
      !lagringFeilet && (await hentLovvalgsperioder(behandlingID)).type === lovvalgsperioderTypes.HENT_FEILET;
    this.setState({ lagringAvLovvalgsperiodeFeilet: lagringFeilet || hentingFeilet });
  };

  debouncedOppdaterFlyt = Utils._debounce(this.oppdaterFlyt, 200);

  sisteTrygdeavgiftStatus?: boolean;

  // Som i FTRL: en endret søknadsperiode eller et endret land må bekreftes i inngangssteget før de andre stegene vises.
  oppdaterInngangErEndret = (inngangErEndret: boolean) => {
    if (inngangErEndret !== this.state.inngangErEndret) this.setState({ inngangErEndret });
  };

  oppdaterTrygdeavgiftStatus = (erTrygdeavgiftGyldig: boolean) => {
    this.sisteTrygdeavgiftStatus = erTrygdeavgiftGyldig;
    this.sendTrygdeavgiftStatus();
  };

  // Alle stegene er montert samtidig, så bare det aktive trygdeavgiftssteget sender statusen fra skjermen. Skjermen
  // rapporterer bare endringer, så den siste statusen sendes også når steget blir aktivt, og når melosys-trygdeavtale
  // har nullstilt den lagrede statusen etter en endret periode eller bestemmelse. Etter en feilet lagring har
  // melosys-api en gammel periode, så steget er ugyldig uansett hvilket steg som er aktivt, som i FTRL.
  sendTrygdeavgiftStatus = () => {
    const { redigerbart } = this.props;
    const { flyt, aktuelleSteg, lagringAvLovvalgsperiodeFeilet } = this.state;
    if (!redigerbart || !flyt) return;
    const trygdeavgiftErAktivt = aktuelleSteg.some((steg) => steg.id === StegNavn.TRYGDEAVGIFT && steg.aktivtSteg);
    let erTrygdeavgiftGyldig = trygdeavgiftErAktivt ? this.sisteTrygdeavgiftStatus : undefined;
    if (lagringAvLovvalgsperiodeFeilet) erTrygdeavgiftGyldig = false;
    if (erTrygdeavgiftGyldig === undefined) return;
    if (erTrygdeavgiftGyldig === (flyt.resultat.erTrygdeavgiftGyldig ?? false)) return;
    this.debouncedOppdaterFlyt({ ...flyt.resultat, erTrygdeavgiftGyldig });
  };

  mapFlytResDtoOmTilAktuelleSteg = (response: Api.Trygdeavtale.FlytResDto): AktueltSteg[] => {
    const { redigerbart } = this.props;
    const { oppsummering } = this.props;
    // Behandlinger avsluttet før prodsetting har ingen trygdeavgift i Melosys, så steget viser bare en melding, som i EU/EØS.
    const erTrygdeavgiftIkkeFastsatt = erAvsluttetFørForskuddsfaktureringAvtaleland(redigerbart, oppsummering);
    const data = {
      data: response.data,
      resultat: response.resultat,
      redigerbart,
    };

    const handlers = {
      fortsett: this.fortsett,
      // Trygdeavgiftsskjermen deles med EU/EØS, der «Bekreft og fortsett» heter bekreft.
      bekreft: this.fortsett,
      tilbake: this.tilbake,
      oppdaterFlyt: this.debouncedOppdaterFlyt,
      oppdaterStatus: this.oppdaterTrygdeavgiftStatus,
      oppdaterInngangErEndret: this.oppdaterInngangErEndret,
      oppfriskFlyt: this.oppfriskFlyt,
      hentFlytOgOppdaterAktuelleSteg: this.hentFlytOgOppdaterAktuelleSteg,
      lagreOgFatteVedtak: this.lagreOgFatteVedtak,
    };

    return response.steg?.map((enkeltSteg: Api.Trygdeavtale.Steg) => {
      const stegMapElement = stegMap[enkeltSteg.navn];
      const { aktivtStegIndex } = this.state;
      return {
        id: enkeltSteg.navn,
        tittel: stegMapElement.tittel,
        stegPosisjon: enkeltSteg.nummer,
        aktivtSteg: aktivtStegIndex === enkeltSteg.nummer,
        komponent: stegMapElement.komponent,
        ...(enkeltSteg.navn === StegNavn.TRYGDEAVGIFT &&
          erTrygdeavgiftIkkeFastsatt && { komponent: TrygdeavgiftIkkeFastsatt }),
        status: enkeltSteg.status === StegStatus.FERDIG ? FANE_STATUS.OK : FANE_STATUS.UBEHANDLET,
        data: { ...data, steg: enkeltSteg },
        handlers,
        vedtakSteg: enkeltSteg.navn === "VEDTAK",
      };
    });
  };

  oppdaterSteg = () => {
    const {
      props: { mottatteOpplysningerFeilmeldinger },
      hentFlytOgOppdaterAktuelleSteg,
    } = this;

    if (Utils._isEmpty(mottatteOpplysningerFeilmeldinger)) {
      hentFlytOgOppdaterAktuelleSteg();
    }
  };

  debouncedOppdaterSteg = Utils._debounce(this.oppdaterSteg, 1250);

  harMottatteOpplysningerFeilmeldinger = () => {
    const { mottatteOpplysningerFeilmeldinger } = this.props;
    const harFeilmeldinger = !Utils._isEmpty(mottatteOpplysningerFeilmeldinger);
    this.setState({ visMottatteOpplysningerFeilmeldinger: harFeilmeldinger });
    return harFeilmeldinger;
  };

  oppdaterAktivtSteg = (nesteStegIndex: number) => {
    const {
      state: { aktuelleSteg },
      harMottatteOpplysningerFeilmeldinger,
    } = this;

    if (!harMottatteOpplysningerFeilmeldinger()) {
      this.setState({
        aktivtStegIndex: nesteStegIndex,
        aktuelleSteg: aktuelleSteg.map((steg: AktueltSteg) => ({
          ...steg,
          aktivtSteg: steg.stegPosisjon === nesteStegIndex,
        })),
        endreFokus: true,
      });
    }
  };

  lagreOgFatteVedtak = async (data: Api.Saksflyt.Vedtak.FattVedtakTrygdeavtaleReqDto) => {
    const {
      props: { behandlingID, lagreAllData, fattVedtak },
      harMottatteOpplysningerFeilmeldinger,
    } = this;

    if (!harMottatteOpplysningerFeilmeldinger()) {
      await lagreAllData();
      return fattVedtak(behandlingID, data);
    }
    return Promise.resolve();
  };

  fortsett = () => {
    const { aktivtStegIndex } = this.state;
    this.oppdaterAktivtSteg(aktivtStegIndex + 1);
  };

  tilbake = () => {
    const { aktivtStegIndex } = this.state;
    this.oppdaterAktivtSteg(aktivtStegIndex - 1);
  };

  render() {
    const {
      state: { aktuelleSteg, visMottatteOpplysningerFeilmeldinger, lagringAvLovvalgsperiodeFeilet },
      props: { behandlingstype, redigerbart },
      oppdaterAktivtSteg,
    } = this;

    const vedtakStegErAktivt = aktuelleSteg?.find((steg: AktueltSteg) => steg.vedtakSteg && steg.aktivtSteg);
    const inngangStegErAktivt = aktuelleSteg?.find((steg: AktueltSteg) => steg.id === "INNGANG" && steg.aktivtSteg);
    const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;
    const synligeSteg = this.state.inngangErEndret
      ? aktuelleSteg?.filter((steg: AktueltSteg) => steg.id === StegNavn.INNGANG)
      : aktuelleSteg;

    return (
      <div className="stegvelger panelSeksjon">
        {aktuelleSteg && (
          <div>
            <StegLinje steg={synligeSteg} stegKlikk={oppdaterAktivtSteg} />
            {!redigerbart && <Innsynsmelding />}
            {lagringAvLovvalgsperiodeFeilet && <LovvalgsperiodeIkkeLagretMelding />}
            {vedtakStegErAktivt && <Feilmeldinger />}
            {erNyVurdering && redigerbart && inngangStegErAktivt && <NyVurderingMelding />}
            {synligeSteg.map((item: AktueltSteg) => (
              <StegFane
                id={item.id}
                key={item.id}
                faneData={item}
                rest={
                  item.id === StegNavn.TRYGDEAVGIFT
                    ? { gyldigTrygdeavtaleSteg: item.status === FANE_STATUS.OK && !lagringAvLovvalgsperiodeFeilet }
                    : undefined
                }
              />
            ))}
          </div>
        )}
        {visMottatteOpplysningerFeilmeldinger && <MottatteOpplysningerFeilmeldinger />}
      </div>
    );
  }
}

export default connector(Stegvelger);
