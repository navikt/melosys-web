import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
import { useDispatch } from "../../../../hooks";
import MKV from "../../../../melosyskodeverk";
import * as Nav from "../../../../navFrontend";
import * as KV from "../../../../kodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Utils from "../../../../utils";
import LabelMedHjelpetekst from "../../../../felleskomponenter/labelMedHjelpetekst";
import { NY_VURDERING_BAKGRUNN_HJELPETEKST } from "../../../ikkeYrkesaktiv/stegKomponenter/vurderingVedtak/tekster";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { anmodningsperiodesvarSelectors } from "../../../../ducks/anmodningsperiodesvar";
import { anmodningsperioderSelectors } from "../../../../ducks/anmodningsperioder";
import { lovvalgsperioderOperations, lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { vedtakOperations } from "../../../../ducks/vedtak";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import VurderingArtikkel16VedtakSchema from "./vurderingArtikkel16VedtakSchema";
import "./vurderingArtikkel16Vedtak.less";
import Innvilgelse from "./komponenter/innvilgelse";
import DelvisInnvilgelse from "./komponenter/delvisInnvilgelse";
import { Avslag } from "./komponenter/avslag";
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

interface VurderingArtikkel16VedtakProps {
  tilbake: () => void;
  redigerbart: boolean;
  harFeilmeldinger: boolean;
  aktivtSteg: boolean | undefined;
  validerMottatteOpplysninger: () => Promise<void>;
  /** Trygdeavgiften er beregnet for perioden fra svaret, så perioden kan ikke forkortes her. */
  harTrygdeavgiftssteg?: boolean;
}

export function VurderingArtikkel16Vedtak({
  redigerbart,
  tilbake,
  harFeilmeldinger,
  aktivtSteg = false,
  validerMottatteOpplysninger,
  harTrygdeavgiftssteg = false,
}: VurderingArtikkel16VedtakProps) {
  const dispatch = useDispatch();
  const [vedtakPending, setVedtakPending] = useState(false);
  const oppdaterFørKontroll = useRef(true);

  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const anmodningsperiode = useSelector(anmodningsperioderSelectors.AnmodningsperiodeSelector);
  const anmodningsperiodesvar = useSelector(anmodningsperiodesvarSelectors.AnmodningsperiodesvarSelector);
  const mottatteOpplysningerStatus = useSelector(
    mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector,
  ) as string;
  const harValgtNorskArbeidsgiver = useSelector(flytSelectors.HarValgtNorskArbeidsgiverSelector);
  const lovvalgsbestemmelse = useSelector(lovvalgsperioderSelectors.LovvalgBestemmelseSelector);
  const forkortLovvalgsperiode = useSelector(erLovvalgsperiodeForkortet);
  const lovvalgsperiodeFom = useSelector(lovvalgsperioderSelectors.FomDatoSelector);
  const lovvalgsperiodeTom = useSelector(lovvalgsperioderSelectors.TomDatoSelector);
  const vedtakstypebegrunnelse = useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0];
  const vedtakstype = useSelector(behandlingsresultatSelectors.VedtakstypeSelector);
  const vedtaksbrevFritekst = useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector);

  const gjeldendePeriode = hentLovvalgsperiode(anmodningsperiodesvar, anmodningsperiode);

  // Lovvalgsperioden hentes på nytt når svaret på anmodningen endres. Felt brukeren har endret, beholdes.
  const values = useMemo<FormValuesProps>(
    () => ({
      forkortLovvalgsperiode,
      fomDato: forkortLovvalgsperiode ? Utils.dato.formatterDatoTilNorsk(lovvalgsperiodeFom) : "",
      tomDato: forkortLovvalgsperiode ? Utils.dato.formatterDatoTilNorsk(lovvalgsperiodeTom) : "",
      vedtakstypebegrunnelse,
      vedtakstype,
      vedtaksbrevFritekst,
      kopiTilArbeidsgiver: false,
    }),
    [
      forkortLovvalgsperiode,
      lovvalgsperiodeFom,
      lovvalgsperiodeTom,
      vedtakstypebegrunnelse,
      vedtakstype,
      vedtaksbrevFritekst,
    ],
  );
  const { control, watch, getValues, handleSubmit, trigger, formState } = useForm<FieldValues>({
    context: {
      behandlingstype,
      lovvalgsperiode: gjeldendePeriode,
    },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingArtikkel16VedtakSchema),
    mode: "onChange",
    values,
    resetOptions: { keepDirtyValues: true },
  });
  const formValues = watch() as FormValuesProps;
  const formIsValid = formState.isValid;

  const endreLovvalgsperiode = (fomdato?: string | null, tomdato?: string | null) =>
    dispatch(lovvalgsperioderOperations.endreLovvalgsPeriode(fomdato ?? "", tomdato ?? undefined));

  useEffect(() => {
    /**
     * Backend tar ansvar for å opprette en lovvalgsperiode ved POST av anmodningsperiodeSvar, med periode enten fra anmodningsperiode(ved innvilgelse eller avslag), eller fra anmodningsperiodeSvar(ved delvis innvilgelse). Henter denne ned her.
     */
    dispatch(lovvalgsperioderOperations.hent(behandlingID));
  }, [anmodningsperiodesvar]);

  async function kontroller(data: { aktivtSteg: boolean; mottatteOpplysningerStatus: string; formIsValid: boolean }) {
    if (redigerbart && data.mottatteOpplysningerStatus === "OK" && data.aktivtSteg && data.formIsValid) {
      setVedtakPending(true);
      const request = {
        behandlingID,
        vedtakstype: getValues("vedtakstype") || FØRSTEGANGSVEDTAK,
        behandlingsresultattype: FASTSATT_LOVVALGSLAND,
        kontrollerSomSkalIgnoreres: getValues("kopiTilArbeidsgiver")
          ? []
          : [MKV.Koder.begrunnelser.kontroll_begrunnelser.OPPHØRT_ARBEIDSGIVER],
        skalRegisteropplysningerOppdateres: oppdaterFørKontroll.current,
      };
      oppdaterFørKontroll.current = false;
      await dispatch(kontrollOperations.kontrollerFerdigbehandling(request));
      setVedtakPending(false);
    }
  }

  const debouncedKontrollerBehandling = useCallback(Utils._debounce(kontroller, 500), []);
  const kontrollerBehandling = () =>
    debouncedKontrollerBehandling({ aktivtSteg, mottatteOpplysningerStatus, formIsValid });

  useEffect(() => {
    kontrollerBehandling();
    return () => debouncedKontrollerBehandling.cancel();
  }, [aktivtSteg, formIsValid, mottatteOpplysningerStatus]);

  const lagreForkortetLovvalgsperiode = (verdier: FormValuesProps) =>
    endreLovvalgsperiode(
      Utils.dato.formatterDatoTilISO(verdier.fomDato),
      Utils.dato.formatterDatoTilISO(verdier.tomDato),
    );

  const vedKlikkForhandsvis = async () => {
    if (!(await trigger())) return false;

    const verdier = getValues() as FormValuesProps;
    if (verdier.forkortLovvalgsperiode) {
      await lagreForkortetLovvalgsperiode(verdier);
    }

    await dispatch(lovvalgsperioderOperations.lagre());

    return true;
  };

  const fattVedtak = async (data: FieldValues) => {
    debouncedKontrollerBehandling.cancel?.();
    const verdier = data as FormValuesProps;

    if (verdier.forkortLovvalgsperiode) {
      await lagreForkortetLovvalgsperiode(verdier);
    }

    setVedtakPending(true);

    validerMottatteOpplysninger()
      .then(() => {
        const request = {
          behandlingsresultatTypeKode: FASTSATT_LOVVALGSLAND,
          fritekst: verdier.vedtaksbrevFritekst,
          begrunnelseFritekst: verdier.vedtaksbrevFritekst,
          fritekstSed: null,
          kopiTilArbeidsgiver: verdier.kopiTilArbeidsgiver,
          mottakerinstitusjoner: null,
          vedtakstype: verdier.vedtakstype || FØRSTEGANGSVEDTAK,
          nyVurderingBakgrunn: verdier.vedtakstypebegrunnelse,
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

  const renderFritekstFelt = () => (
    <Forms.Textarea
      name="vedtaksbrevFritekst"
      control={control}
      label="Fritekstfelt til begrunnelse"
      readOnly={!redigerbart}
      maxLength={4000}
    />
  );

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
          <Forms.Checkbox
            name="kopiTilArbeidsgiver"
            control={control}
            label="Send orienteringsbrev til arbeidsgiver/virksomhet"
            onChange={kontrollerBehandling}
          />
        </Nav.Column>
      </Nav.Row>
    ) : null;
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
            control={control}
            formValues={formValues}
            vedKlikkForhandsvis={vedKlikkForhandsvis}
            stegErGyldig={stegErGyldig}
            erStorbrittaniaArt18_1Bestemmelse={erStorbrittaniaArt181Bestemmelse}
            erUtsendt={erUtsendt}
            visPeriodeForkorter={!harTrygdeavgiftssteg}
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
            control={control}
            formValues={formValues}
            vedKlikkForhandsvis={vedKlikkForhandsvis}
            stegErGyldig={stegErGyldig}
            erStorbrittaniaArt18_1Bestemmelse={erStorbrittaniaArt181Bestemmelse}
            erUtsendt={erUtsendt}
            visPeriodeForkorter={!harTrygdeavgiftssteg}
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
          {erNyVurdering && (
            <Nav.Row className="vedtakstype">
              <Nav.Column xs="7">
                <Forms.Select
                  label={
                    <LabelMedHjelpetekst
                      label="Oppgi grunn for nytt vedtak (Obligatorisk)"
                      hjelpetekst={NY_VURDERING_BAKGRUNN_HJELPETEKST}
                    />
                  }
                  name="vedtakstypebegrunnelse"
                  readOnly={!redigerbart}
                  control={control}
                >
                  {MKV.KTObjects.begrunnelser.nyvurderingbakgrunner?.map((bakgrunn: KTObject) => (
                    <option key={bakgrunn.kode} value={bakgrunn.kode}>
                      {bakgrunn.term}
                    </option>
                  ))}
                </Forms.Select>
              </Nav.Column>
            </Nav.Row>
          )}
          {erNyVurdering && redigerbart && (
            <Nav.Alert variant="info">{KV.Koder.AlertstripeTekst.NY_VURDERING_MEDL_TEKST}</Nav.Alert>
          )}
          <Mui.StegKnapper
            bekreftKnappProps={{
              loading: vedtakPending,
              disabled: !stegErGyldig,
              onClick: handleSubmit(fattVedtak),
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

export default VurderingArtikkel16Vedtak;
