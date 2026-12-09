import { useCallback, useEffect, useState } from "react";
import { connect, ConnectedProps, useSelector } from "react-redux";
import { useDispatch } from "../../../../hooks";
import { getFormValues, InjectedFormProps, isValid, reduxForm } from "redux-form";
import MKV from "../../../../melosyskodeverk";
import * as Nav from "../../../../navFrontend";
import * as KV from "../../../../kodeverk";
import * as Skjema from "../../../../felleskomponenter/skjema";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Utils from "../../../../utils";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { anmodningsperiodesvarSelectors } from "../../../../ducks/anmodningsperiodesvar";
import { anmodningsperioderSelectors } from "../../../../ducks/anmodningsperioder";
import { lovvalgsperioderOperations, lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { vedtakOperations } from "../../../../ducks/vedtak";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import { lagYupToReduxformErrorMapper } from "../../../../yup";
import VurderingArtikkel16VedtakSchema from "./vurderingArtikkel16VedtakSchema";
import "./vurderingArtikkel16Vedtak.less";
import Innvilgelse from "./komponenter/innvilgelse";
import DelvisInnvilgelse from "./komponenter/delvisInnvilgelse";
import { Avslag } from "./komponenter/avslag";
import { AnmodningsperiodesvarResDto } from "../../../../services/modules/anmodningsperioder/svar/svar";
import { Anmodningsperiode } from "../../../../services/modules/anmodningsperioder";
import { RootState } from "AppTypes";
import { erLovvalgsperiodeForkortet, hentLovvalgsperiode } from "./komponenter/utils";
import { kontrollOperations } from "../../../../ducks/kontroll";
import { flytSelectors } from "../../../../ducks/flyt";

const { INNVILGELSE, DELVIS_INNVILGELSE, AVSLAG } = MKV.Koder.anmodningsperiodesvartyper;
const { FØRSTEGANGSVEDTAK } = MKV.Koder.vedtakstyper;
const { FASTSATT_LOVVALGSLAND } = MKV.Koder.behandlinger.behandlingsresultattyper;

export interface FormValuesProps {
  forkortLovvalgsperiode: boolean;
  tomDato: string;
  fomDato: string;
  vedtakstypebegrunnelse: string | undefined;
  vedtakstype: string | undefined;
  vedtaksbrevFritekst: string | undefined;
  kopiTilArbeidsgiver: boolean;
}

const mapStateToProps = (state: RootState, ownProps: { periodeErValgtIPeriodesteg?: boolean }) => {
  // Perioden er forkortet i periodesteget, og skal ikke forkortes på nytt her.
  const forkortLovvalgsperiode = !ownProps.periodeErValgtIPeriodesteg && erLovvalgsperiodeForkortet(state);
  return {
    behandlingstype: behandlingerSelectors.BehandlingstypeKodeSelector(state),
    behandlingstema: behandlingerSelectors.BehandlingstemaKodeSelector(state),
    lovvalgsperioder: lovvalgsperioderSelectors.LovvalgsperioderSelector(state),
    anmodningsperiode: anmodningsperioderSelectors.AnmodningsperiodeSelector(state),
    anmodningsperiodesvar: anmodningsperiodesvarSelectors.AnmodningsperiodesvarSelector(state),
    formValues: getFormValues(KV.Form.ARTIKKEL_16_1_VEDTAK)(state) as FormValuesProps,
    initialValues: {
      forkortLovvalgsperiode,
      fomDato: forkortLovvalgsperiode
        ? Utils.dato.formatterDatoTilNorsk(lovvalgsperioderSelectors.FomDatoSelector(state))
        : "",
      tomDato: forkortLovvalgsperiode
        ? Utils.dato.formatterDatoTilNorsk(lovvalgsperioderSelectors.TomDatoSelector(state))
        : "",
      vedtakstypebegrunnelse: behandlingsresultatSelectors.BegrunnelseKoderSelector(state)[0],
      vedtakstype: behandlingsresultatSelectors.VedtakstypeSelector(state),
      vedtaksbrevFritekst: behandlingsresultatSelectors.BegrunnelseFritekstSelector(state),
      kopiTilArbeidsgiver: false,
    },
  };
};

const connector = connect(mapStateToProps);

type PropsFromRedux = ConnectedProps<typeof connector>;

type VurderingArtikkel16VedtakProps = PropsFromRedux & {
  anmodningsperiodesvar: AnmodningsperiodesvarResDto;
  anmodningsperiode: Anmodningsperiode;
  behandlingstype: string;
  behandlingstema: string;
  formValues: FormValuesProps;
  tilbake: () => void;
  redigerbart: boolean;
  harFeilmeldinger: boolean;
  aktivtSteg: boolean | undefined;
  validerMottatteOpplysninger: () => Promise<void>;
  /** Perioden er valgt og lagret i periodesteget før trygdeavgift, og kan ikke endres her. */
  periodeErValgtIPeriodesteg?: boolean;
};

export function VurderingArtikkel16Vedtak({
  redigerbart,
  anmodningsperiode,
  anmodningsperiodesvar,
  formValues,
  behandlingstype,
  behandlingstema,
  touch,
  tilbake,
  harFeilmeldinger,
  aktivtSteg = false,
  validerMottatteOpplysninger,
  periodeErValgtIPeriodesteg = false,
}: VurderingArtikkel16VedtakProps & InjectedFormProps<FormValuesProps, VurderingArtikkel16VedtakProps>) {
  const dispatch = useDispatch();
  const [vedtakPending, setVedtakPending] = useState(false);
  let oppdaterFørKontroll = true;

  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const mottatteOpplysningerStatus = useSelector(
    mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector,
  ) as string;
  const harValgtNorskArbeidsgiver = useSelector(flytSelectors.HarValgtNorskArbeidsgiverSelector);
  const formIsValid = useSelector(isValid(KV.Form.ARTIKKEL_16_1_VEDTAK));
  const lovvalgsbestemmelse = useSelector(lovvalgsperioderSelectors.LovvalgBestemmelseSelector);
  const lovvalgsperiode = useSelector(lovvalgsperioderSelectors.PeriodeSelector);

  const endreLovvalgsperiode = (fomdato?: string | null, tomdato?: string | null) =>
    dispatch(lovvalgsperioderOperations.endreLovvalgsPeriode(fomdato ?? "", tomdato ?? undefined));

  useEffect(() => {
    /**
     * Backend tar ansvar for å opprette en lovvalgsperiode ved POST av anmodningsperiodeSvar, med periode enten fra anmodningsperiode(ved innvilgelse eller avslag), eller fra anmodningsperiodeSvar(ved delvis innvilgelse). Henter denne ned her.
     */
    dispatch(lovvalgsperioderOperations.hent(behandlingID));
  }, [anmodningsperiodesvar]);

  async function kontroller(data: {
    aktivtSteg: boolean;
    mottatteOpplysningerStatus: string;
    formIsValid: boolean;
    formValues: FormValuesProps;
  }) {
    if (redigerbart && data.mottatteOpplysningerStatus === "OK" && data.aktivtSteg && data.formIsValid) {
      setVedtakPending(true);
      const request = {
        behandlingID,
        vedtakstype: data.formValues.vedtakstype || FØRSTEGANGSVEDTAK,
        behandlingsresultattype: FASTSATT_LOVVALGSLAND,
        kontrollerSomSkalIgnoreres: data.formValues.kopiTilArbeidsgiver
          ? []
          : [MKV.Koder.begrunnelser.kontroll_begrunnelser.OPPHØRT_ARBEIDSGIVER],
        skalRegisteropplysningerOppdateres: oppdaterFørKontroll,
      };
      oppdaterFørKontroll = false;
      await dispatch(kontrollOperations.kontrollerFerdigbehandling(request));
      setVedtakPending(false);
    }
  }

  const debouncedKontrollerBehandling = useCallback(Utils._debounce(kontroller, 500), []);

  useEffect(() => {
    debouncedKontrollerBehandling({ aktivtSteg, formValues, mottatteOpplysningerStatus, formIsValid });
    return () => debouncedKontrollerBehandling.cancel();
  }, [aktivtSteg, formIsValid, mottatteOpplysningerStatus, formValues?.kopiTilArbeidsgiver]);

  const validerForm = () => {
    touch("vedtakstype");
    touch("vedtakstypebegrunnelse");
    touch("fomDato");
    touch("tomDato");
    return formIsValid;
  };

  const forkortLovvalgsperiode = () =>
    endreLovvalgsperiode(
      Utils.dato.formatterDatoTilISO(formValues.fomDato),
      Utils.dato.formatterDatoTilISO(formValues.tomDato),
    );

  const vedKlikkForhandsvis = async () => {
    if (!validerForm()) return false;
    // Lovvalgsperioden er allerede lagret, og trygdeavgiften er beregnet for den.
    if (periodeErValgtIPeriodesteg) return true;

    if (formValues.forkortLovvalgsperiode) {
      await forkortLovvalgsperiode();
    }

    await dispatch(lovvalgsperioderOperations.lagre());

    return true;
  };

  const vedKlikk = async () => {
    debouncedKontrollerBehandling.cancel?.();

    if (!validerForm()) return;

    if (formValues.forkortLovvalgsperiode && !periodeErValgtIPeriodesteg) {
      await forkortLovvalgsperiode();
    }

    setVedtakPending(true);

    validerMottatteOpplysninger()
      .then(() => {
        const request = {
          behandlingsresultatTypeKode: FASTSATT_LOVVALGSLAND,
          fritekst: formValues.vedtaksbrevFritekst,
          begrunnelseFritekst: formValues.vedtaksbrevFritekst,
          fritekstSed: null,
          kopiTilArbeidsgiver: formValues.kopiTilArbeidsgiver,
          mottakerinstitusjoner: null,
          vedtakstype: formValues.vedtakstype || FØRSTEGANGSVEDTAK,
          nyVurderingBakgrunn: formValues.vedtakstypebegrunnelse,
        };
        dispatch(vedtakOperations.fatt(behandlingID, request)).then((res) => {
          if (res.data?.data?.error) {
            setVedtakPending(false);
          }
        });
      })
      .catch(() => setVedtakPending(false));
  };

  const { anmodningsperiodeSvarType } = anmodningsperiodesvar;

  const renderFritekstFelt = useCallback(
    () => (
      <Skjema.Textarea
        feltNavn="vedtaksbrevFritekst"
        label="Fritekstfelt til begrunnelse"
        readOnly={!redigerbart}
        maxLength={4000}
      />
    ),
    [formValues?.vedtaksbrevFritekst, redigerbart],
  );

  if (!formValues) return null;

  const erStorbrittaniaArt181Bestemmelse =
    lovvalgsbestemmelse ===
    MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia.KONV_EFTA_STORBRITANNIA_ART18_1;
  const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;
  const visOrienteringsbrevArbeidsgiver = harValgtNorskArbeidsgiver && !erNyVurdering;
  const skalSendeOrienteringsbrevArbeidsgiver = visOrienteringsbrevArbeidsgiver && formValues.kopiTilArbeidsgiver;
  const renderKopiTilArbeidsgiverFelt = () =>
    redigerbart && visOrienteringsbrevArbeidsgiver ? (
      <Nav.Row>
        <Nav.Column xs="7">
          <Skjema.Checkbox feltNavn="kopiTilArbeidsgiver" label="Send orienteringsbrev til arbeidsgiver/virksomhet" />
        </Nav.Column>
      </Nav.Row>
    ) : null;
  const gjeldendePeriode = periodeErValgtIPeriodesteg
    ? { fom: lovvalgsperiode.fom, tom: lovvalgsperiode.tom }
    : hentLovvalgsperiode(anmodningsperiodesvar, anmodningsperiode);
  const gjenopprettUforkortetPeriode = () => endreLovvalgsperiode(gjeldendePeriode.fom, gjeldendePeriode.tom);
  const erUtsendt =
    MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER === behandlingstema ||
    MKV.Koder.behandlinger.behandlingstema.UTSENDT_SELVSTENDIG === behandlingstema;

  const finnVedtakInnhold = (svarType: string | null | undefined, stegErGyldig: boolean) => {
    if (svarType === null || svarType === undefined) {
      return (
        <Nav.Alert variant="error">
          Det mangler svar på anmodningen. Vedtak kan ikke fattes før svaret er registrert.
        </Nav.Alert>
      );
    }

    switch (svarType) {
      case INNVILGELSE:
        return (
          <Innvilgelse
            redigerbart={redigerbart}
            behandlingID={behandlingID}
            renderFritekstFelt={renderFritekstFelt}
            vedtaksbrevFritekst={formValues.vedtaksbrevFritekst}
            gjeldendePeriode={gjeldendePeriode}
            visOrienteringsbrevArbeidsgiver={skalSendeOrienteringsbrevArbeidsgiver}
            renderKopiTilArbeidsgiverFelt={renderKopiTilArbeidsgiverFelt}
            onPeriodeForkorterUncheck={gjenopprettUforkortetPeriode}
            formValues={formValues}
            vedKlikkForhandsvis={vedKlikkForhandsvis}
            stegErGyldig={stegErGyldig}
            erStorbrittaniaArt18_1Bestemmelse={erStorbrittaniaArt181Bestemmelse}
            erUtsendt={erUtsendt}
            visPeriodeForkorter={!periodeErValgtIPeriodesteg}
          />
        );
      case DELVIS_INNVILGELSE:
        return (
          <DelvisInnvilgelse
            redigerbart={redigerbart}
            behandlingID={behandlingID}
            renderFritekstFelt={renderFritekstFelt}
            vedtaksbrevFritekst={formValues.vedtaksbrevFritekst}
            gjeldendePeriode={gjeldendePeriode}
            visOrienteringsbrevArbeidsgiver={skalSendeOrienteringsbrevArbeidsgiver}
            renderKopiTilArbeidsgiverFelt={renderKopiTilArbeidsgiverFelt}
            onPeriodeForkorterUncheck={gjenopprettUforkortetPeriode}
            formValues={formValues}
            vedKlikkForhandsvis={vedKlikkForhandsvis}
            stegErGyldig={stegErGyldig}
            erStorbrittaniaArt18_1Bestemmelse={erStorbrittaniaArt181Bestemmelse}
            erUtsendt={erUtsendt}
            visPeriodeForkorter={!periodeErValgtIPeriodesteg}
          />
        );
      case AVSLAG:
        return (
          <Avslag
            redigerbart={redigerbart}
            behandlingID={behandlingID}
            renderFritekstFelt={renderFritekstFelt}
            vedtaksbrevFritekst={formValues.vedtaksbrevFritekst}
            visOrienteringsbrevArbeidsgiver={skalSendeOrienteringsbrevArbeidsgiver}
            renderKopiTilArbeidsgiverFelt={renderKopiTilArbeidsgiverFelt}
            gjeldendePeriode={gjeldendePeriode}
            erStorbrittaniaArt18_1Bestemmelse={erStorbrittaniaArt181Bestemmelse}
          />
        );
      default:
        throw new Error(`AnmodningsperiodeSvarType ${svarType} er ugyldig`);
    }
  };

  const harGyldigSvarType =
    anmodningsperiodeSvarType === INNVILGELSE ||
    anmodningsperiodeSvarType === DELVIS_INNVILGELSE ||
    anmodningsperiodeSvarType === AVSLAG;
  const stegErGyldig =
    redigerbart && harGyldigSvarType && formIsValid && (!harFeilmeldinger || anmodningsperiodeSvarType === AVSLAG);
  const vedtakInnhold = finnVedtakInnhold(anmodningsperiodeSvarType, stegErGyldig);

  return (
    <div className="vurderingArtikkel16Vedtak">
      {vedtakInnhold}
      <Nav.Row>
        <Nav.Column xs="7">
          {erNyVurdering && <Skjema.Vedtakstype redigerbart={redigerbart} className="vedtakstype" />}
          {erNyVurdering && redigerbart && (
            <Nav.Alert variant="info">{KV.Koder.AlertstripeTekst.NY_VURDERING_MEDL_TEKST}</Nav.Alert>
          )}
          <Mui.StegKnapper
            bekreftKnappProps={{
              loading: vedtakPending,
              disabled: !stegErGyldig,
              onClick: vedKlikk,
            }}
            bekreftTekst="Fatt vedtak"
            tilbakeKnappProps={{
              onClick: tilbake,
              disabled: !redigerbart,
            }}
          />
        </Nav.Column>
      </Nav.Row>
    </div>
  );
}

const VurderingArtikkel16VedtakForm = reduxForm<FormValuesProps, VurderingArtikkel16VedtakProps>({
  form: KV.Form.ARTIKKEL_16_1_VEDTAK,
  enableReinitialize: true,
  destroyOnUnmount: true,
  keepDirtyOnReinitialize: true,
  updateUnregisteredFields: true,
  validate: (values, props) =>
    lagYupToReduxformErrorMapper(VurderingArtikkel16VedtakSchema, {
      context: {
        behandlingstype: props.behandlingstype,
        lovvalgsperiode: hentLovvalgsperiode(props.anmodningsperiodesvar, props.anmodningsperiode),
      },
    })(values),
})(VurderingArtikkel16Vedtak);

export default connector(VurderingArtikkel16VedtakForm);
