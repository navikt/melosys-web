import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
// @ts-expect-error generisk beskrivelse
import * as EKV from "eessi-kodeverk";

import MKV from "../../../../melosyskodeverk";

import * as Nav from "../../../../navFrontend";
import * as Utils from "../../../../utils";
import * as KV from "../../../../kodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Mui from "../../../../felleskomponenter/ui";
import { useDispatch } from "../../../../hooks";
import Dokumentliste, {
  BrevDokumentMetadataType,
  SedDokumentMetadataType,
} from "../../../../felleskomponenter/dokumentliste";
import LabelMedHjelpetekst from "../../../../felleskomponenter/labelMedHjelpetekst";
import { NY_VURDERING_BAKGRUNN_HJELPETEKST } from "../../../ikkeYrkesaktiv/stegKomponenter/vurderingVedtak/tekster";

import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { lovvalgsperioderOperations, lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { redigerbartSelectors } from "../../../../ducks/redigerbart";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import { avklartefaktaSelectors } from "../../../../ducks/avklartefakta";
import { vedtakOperations } from "../../../../ducks/vedtak";

import { skalVisePeriodeOgTrygdeavgiftForArtikkel13 } from "../../saksbehandling/stegMap/artikkel13Flyt";
import { erFeatureToggleEnabled } from "../../../../featuretoggle";
import { MELOSYS_ARTIKKEL_13_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import VurderingArtikkel13_x_vedtakSchema from "./vurderingArtikkel13_x_vedtakSchema";
import "./vurderingArtikkel13_x_vedtak.less";

type Mottakerinstitusjoner = Record<string, { id?: string; kreverMottakerinstitusjon?: boolean } | undefined>;

interface KontrollData {
  aktivtSteg: boolean;
  formIsValid: boolean;
  mottatteOpplysningerStatus: string;
  vedtakstype?: string;
}

interface VurderingArtikkel13_x_vedtakProps {
  tilstand: { overskrift: string };
  tilbake: () => void;
  harFeilmeldinger: boolean;
  aktivtSteg?: boolean;
  kontrollerFerdigbehandling: (request: unknown) => Promise<unknown>;
  validerMottatteOpplysninger: () => Promise<unknown>;
}

function VurderingArtikkel13_x_vedtak({
  tilstand: { overskrift },
  tilbake,
  harFeilmeldinger,
  aktivtSteg = false,
  kontrollerFerdigbehandling,
  validerMottatteOpplysninger,
}: VurderingArtikkel13_x_vedtakProps) {
  const dispatch = useDispatch();
  const redigerbart = useSelector(redigerbartSelectors.RedigerbartSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const lovvalgsperiodeTom = useSelector(lovvalgsperioderSelectors.TomDatoSelector);
  const soknadsperiode = useSelector(mottatteOpplysningerSelectors.PeriodeSelector);
  const mottatteOpplysningerStatus = useSelector(mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector);
  const harLandSomKreverSED = useSelector(avklartefaktaSelectors.LandSomKreverSEDSelector).length > 0;
  const landSomKreverSED: KTObject[] = useSelector(avklartefaktaSelectors.LandSomKreverSEDKTSelector) || [];
  const visPeriode = useSelector(
    (state) =>
      !skalVisePeriodeOgTrygdeavgiftForArtikkel13({
        artikkel13ForskuddsfaktureringToggleEnabled: erFeatureToggleEnabled(
          MELOSYS_ARTIKKEL_13_FORSKUDDSFAKTURERING,
          state,
        ),
        generiskStegRedigerbart: redigerbartSelectors.GeneriskStegRedigerbartSelector(state),
        oppsummering: behandlingerSelectors.OppsummeringSelector(state),
      }),
  );
  const [vedtakPending, setVedtakPending] = useState(false);

  const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;

  const { control, watch, getValues, handleSubmit, trigger, formState } = useForm({
    context: { soknadsperiode, behandlingstype },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingArtikkel13_x_vedtakSchema),
    mode: "onChange",
    defaultValues: {
      forkortLovvalgsperiode:
        visPeriode &&
        lovvalgsperiodeTom !== null &&
        Utils.dato.datoDiffPure(soknadsperiode.tom, lovvalgsperiodeTom, "days") !== 0,
      tomDato: Utils.dato.formatterDatoTilNorsk(lovvalgsperiodeTom),
      fomDato: Utils.dato.formatterDatoTilNorsk(useSelector(lovvalgsperioderSelectors.FomDatoSelector)),
      vedtakstypebegrunnelse: useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0],
      vedtakstype: useSelector(behandlingsresultatSelectors.VedtakstypeSelector),
      vedtaksbrevFritekst: useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector),
      mottakerinstitusjoner: {},
      fritekstSed: null,
    },
  });
  const {
    forkortLovvalgsperiode,
    fomDato,
    tomDato,
    vedtaksbrevFritekst,
    fritekstSed,
    vedtakstype,
    vedtakstypebegrunnelse,
  } = watch();
  const mottakerinstitusjoner: Mottakerinstitusjoner = watch("mottakerinstitusjoner") ?? {};
  const formIsValid = formState.isValid;

  const landMedMottakerinstitusjon = landSomKreverSED.filter(({ kode }) => kode !== MKV.Koder.landkoder.NO);

  const fom = Utils.dato.formatterDatoTilNorsk((forkortLovvalgsperiode && fomDato) || soknadsperiode.fom);
  const tom = Utils.dato.formatterDatoTilNorsk((forkortLovvalgsperiode && tomDato) || soknadsperiode.tom);

  const kontrollerBehandling = async (data: KontrollData) => {
    if (redigerbart && data.mottatteOpplysningerStatus === "OK" && data.aktivtSteg && data.formIsValid) {
      setVedtakPending(true);
      const request = {
        behandlingID,
        vedtakstype: data.vedtakstype || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
        behandlingsresultattype: MKV.Koder.behandlinger.behandlingsresultattyper.FORELOEPIG_FASTSATT_LOVVALGSLAND,
        skalRegisteropplysningerOppdateres: false, // Backend oppdaterer registeropplysninger ved vedtak - ikke her, unngår race condition
      };
      try {
        await kontrollerFerdigbehandling(request);
      } finally {
        setVedtakPending(false);
      }
    }
  };
  const debouncedKontrollerBehandling = useCallback(Utils._debounce(kontrollerBehandling, 500), [
    kontrollerFerdigbehandling,
  ]);

  // Kontrollen er et serverkall som skal kjøres når steget blir aktivt, når mottatte opplysninger er lagret,
  // og når skjemaet blir gyldig.
  useEffect(() => {
    debouncedKontrollerBehandling({ aktivtSteg, formIsValid, mottatteOpplysningerStatus, vedtakstype });
    return () => debouncedKontrollerBehandling.cancel();
  }, [aktivtSteg, formIsValid, mottatteOpplysningerStatus]);

  const oppdaterLovvalgsperiode = async (fomdato: string, tomdato: string) => {
    await dispatch(lovvalgsperioderOperations.endreLovvalgsPeriode(fomdato, tomdato));
    dispatch(lovvalgsperioderOperations.lagre());
  };

  const lagreLovvalgsperiode = () => {
    if (!redigerbart || !visPeriode) return;
    const verdier = getValues();
    if (!verdier.forkortLovvalgsperiode) {
      oppdaterLovvalgsperiode(soknadsperiode.fom, soknadsperiode.tom);
    } else {
      const isoFomDato = Utils.dato.formatterDatoTilISO(verdier.fomDato, null);
      const isoTomDato = Utils.dato.formatterDatoTilISO(verdier.tomDato, null);
      if (isoFomDato && isoTomDato) oppdaterLovvalgsperiode(isoFomDato, isoTomDato);
    }
    debouncedKontrollerBehandling({ aktivtSteg, formIsValid, mottatteOpplysningerStatus, vedtakstype });
  };

  const skalViseSedAlternativer = redigerbart && harLandSomKreverSED;

  const pdfDokumenter: (BrevDokumentMetadataType | SedDokumentMetadataType)[] = [
    {
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.INNVILGELSE_YRKESAKTIV_FLERE_LAND,
        mottaker: MKV.Koder.mottakerroller.BRUKER,
        fritekst: vedtaksbrevFritekst,
      },
    },
  ];

  if (skalViseSedAlternativer) {
    pdfDokumenter.push({
      sedType: EKV.Koder.sedtyper.A003,
      sedData: {
        fritekst: fritekstSed,
      },
    });
  }

  const fattVedtak = () => {
    debouncedKontrollerBehandling.cancel?.();

    setVedtakPending(true);

    validerMottatteOpplysninger()
      .then(() =>
        dispatch(
          vedtakOperations.fatt(behandlingID, {
            behandlingsresultatTypeKode:
              MKV.Koder.behandlinger.behandlingsresultattyper.FORELOEPIG_FASTSATT_LOVVALGSLAND,
            fritekst: vedtaksbrevFritekst,
            fritekstSed,
            mottakerinstitusjoner: landMedMottakerinstitusjon
              .map(({ kode }) => mottakerinstitusjoner[kode])
              .filter((institusjon) => institusjon?.kreverMottakerinstitusjon)
              .map((institusjon) => institusjon!.id),
            vedtakstype: vedtakstype || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
            nyVurderingBakgrunn: vedtakstypebegrunnelse,
          }),
        ).then((res: any) => {
          if (res.data?.data?.error) {
            setVedtakPending(false);
          }
        }),
      )
      .catch(() => setVedtakPending(false));
  };

  const stegErGyldig = redigerbart && formIsValid && !harFeilmeldinger;
  return (
    <form onSubmit={handleSubmit(fattVedtak)} className="vurderingArtikkel13_x_vedtak">
      <Nav.Heading level="1" className="stegvelgertittel">
        {overskrift}
      </Nav.Heading>
      {redigerbart && visPeriode && (
        <>
          <Nav.BodyLong weight="semibold" size="small" className="undertittel">
            Lovvalgsperiode
          </Nav.BodyLong>
          <Nav.Row className="lovvalgsperiode">
            <Nav.Column xs="6">
              {fom} - {tom}
            </Nav.Column>
          </Nav.Row>
        </>
      )}
      {visPeriode && (
        <Forms.PeriodeForkorter
          control={control}
          redigerbart={redigerbart}
          checkboxFeltnavn="forkortLovvalgsperiode"
          checkboxLabel="Lovvalget innvilges for en kortere periode"
          fomFeltnavn="fomDato"
          tomFeltnavn="tomDato"
          minDate={Utils.dato.isoStringTilDate(soknadsperiode.fom)}
          maxDate={Utils.dato.isoStringTilDate(soknadsperiode.tom)}
          onCheckedChange={lagreLovvalgsperiode}
          onFomChange={lagreLovvalgsperiode}
          onTomChange={lagreLovvalgsperiode}
        />
      )}
      {erNyVurdering && (
        <Nav.Row>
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
      <Nav.Row className="fritekst">
        <Nav.Column xs="8">
          <Forms.Textarea
            name="vedtaksbrevFritekst"
            control={control}
            label="Fritekst til begrunnelse"
            readOnly={!redigerbart}
            maxLength={4000}
          />
        </Nav.Column>
      </Nav.Row>
      {skalViseSedAlternativer && (
        <Nav.Row className="fritekstSed">
          <Nav.Column xs="8">
            <Forms.Textarea
              name="fritekstSed"
              control={control}
              label="Ytterligere informasjon til SED (valgfri)"
              maxLength={500}
              readOnly={!redigerbart}
            />
          </Nav.Column>
        </Nav.Row>
      )}
      <Nav.Row>
        <Nav.Column xs="8">
          {landMedMottakerinstitusjon.map(({ kode, term }) => (
            <Forms.Mottakerinstitusjonvelger
              key={kode}
              control={control}
              redigerbart={redigerbart}
              bucType={EKV.Koder.buctyper.legislation.LA_BUC_02}
              landkode={kode}
              name={`mottakerinstitusjoner.${kode}.id`}
              kreverFeltnavn={`mottakerinstitusjoner.${kode}.kreverMottakerinstitusjon`}
              label={`Velg institusjon i ${term} som skal motta SED`}
              shouldUnregister
            />
          ))}
        </Nav.Column>
      </Nav.Row>
      <Nav.Row>
        <Nav.Column xs="8">
          {stegErGyldig && (
            <Dokumentliste behandlingID={behandlingID} dokumenter={pdfDokumenter} validateOnClick={trigger} />
          )}
        </Nav.Column>
      </Nav.Row>
      {erNyVurdering && redigerbart && (
        <Nav.Alert variant="info">{KV.Koder.AlertstripeTekst.NY_VURDERING_MEDL_TEKST}</Nav.Alert>
      )}
      <Mui.StegKnapper
        bekreftKnappProps={{
          loading: vedtakPending,
          disabled: !stegErGyldig,
        }}
        bekreftTekst="Fatt vedtak"
        tilbakeKnappProps={{
          onClick: (e: React.MouseEvent) => {
            e.preventDefault();
            tilbake();
          },
          disabled: !redigerbart,
        }}
      />
    </form>
  );
}

export default VurderingArtikkel13_x_vedtak;
