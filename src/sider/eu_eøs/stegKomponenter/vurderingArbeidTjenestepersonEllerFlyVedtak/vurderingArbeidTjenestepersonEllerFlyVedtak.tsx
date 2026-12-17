import { useCallback, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { Control, FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
// @ts-expect-error generisk beskrivelse
import * as EKV from "eessi-kodeverk";

import MKV, { MKVUtils } from "../../../../melosyskodeverk";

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
import {
  konverterAvklartfaktaTilStegData,
  lagAvklartfakta,
  slettAvklartfakta,
} from "../../../../felleskomponenter/stegvelger";
import { BOOLSK_STRING } from "../../../../constants";
import { NY_VURDERING_BAKGRUNN_HJELPETEKST } from "../../../ikkeYrkesaktiv/stegKomponenter/vurderingVedtak/tekster";

import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import { avklartefaktaSelectors } from "../../../../ducks/avklartefakta";
import { fagsakSelectors } from "../../../../ducks/fagsaker";
import { vedtakOperations, vedtakSelectors } from "../../../../ducks/vedtak";
import { landkoderSelectors } from "../../../../ducks/landkoder";

import VurderingArbeidTjenestepersonEllerFlyVedtakSchema from "./vurderingArbeidTjenestepersonEllerFlyVedtakSchema";

type Mottakerinstitusjoner = Record<string, { id?: string; kreverMottakerinstitusjon?: boolean } | undefined>;

interface InformertMyndighetFakta {
  subjektID?: string;
  [key: string]: unknown;
}

interface KontrollData {
  aktivtSteg: boolean;
  mottatteOpplysningerStatus: string;
  kopiTilArbeidsgiver: boolean;
}

interface InformertMyndighetVelgerProps {
  control: Control<FieldValues>;
  redigerbart: boolean;
  oppdaterData: (data: unknown) => void;
  slettData: (data?: unknown) => void;
  informertMyndighetFakta: InformertMyndighetFakta;
}

function InformertMyndighetVelger({
  control,
  redigerbart,
  oppdaterData,
  slettData,
  informertMyndighetFakta,
}: InformertMyndighetVelgerProps) {
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);

  // Landet ligger i avklartefakta og skal bare være med i stegdataene mens velgeren vises.
  useEffect(() => {
    oppdaterData(
      konverterAvklartfaktaTilStegData(MKV.Koder.avklartefaktatyper.INFORMERT_MYNDIGHET, informertMyndighetFakta),
    );
    return () => {
      slettData(slettAvklartfakta(MKV.Koder.avklartefaktatyper.INFORMERT_MYNDIGHET));
    };
  }, []);

  return (
    <Forms.LandVelger
      control={control}
      name="mottakerLand"
      label="Hvilket land skal informeres?"
      land={land}
      visLandkode
      disabled={!redigerbart}
      onChange={(landkode) =>
        oppdaterData(lagAvklartfakta(MKV.Koder.avklartefaktatyper.INFORMERT_MYNDIGHET, landkode, BOOLSK_STRING.SANN))
      }
    />
  );
}

const skalViseSendOrienteringsbrev = (sakstype: string, behandlingstema: string) =>
  sakstype === MKV.Koder.sakstyper.EU_EOS &&
  [
    MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER,
    MKV.Koder.behandlinger.behandlingstema.ARBEID_TJENESTEPERSON_ELLER_FLY,
  ].includes(behandlingstema);

interface VurderingArbeidTjenestepersonEllerFlyVedtakProps {
  redigerbart: boolean;
  lovvalgsbestemmelseSomSkalVises?: string;
  informertMyndighetFakta?: InformertMyndighetFakta;
  harFeilmeldinger: boolean;
  aktivtSteg?: boolean;
  tilbake: () => void;
  lagreLovvalgsperioder: () => void;
  oppdaterData: (data: unknown) => void;
  slettData: (data?: unknown) => void;
  kontrollerFerdigbehandling: (request: unknown) => Promise<unknown>;
  validerMottatteOpplysninger: () => Promise<unknown>;
}

function VurderingArbeidTjenestepersonEllerFlyVedtak({
  redigerbart,
  lovvalgsbestemmelseSomSkalVises = "",
  informertMyndighetFakta = {},
  harFeilmeldinger,
  aktivtSteg = false,
  tilbake,
  lagreLovvalgsperioder,
  oppdaterData,
  slettData,
  kontrollerFerdigbehandling,
  validerMottatteOpplysninger,
}: VurderingArbeidTjenestepersonEllerFlyVedtakProps) {
  const dispatch = useDispatch();
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const sakstype = useSelector(fagsakSelectors.SakstypeKodeSelector);
  const mottatteOpplysningerStatus = useSelector(mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector);
  const selvstendigArbeid = useSelector(mottatteOpplysningerSelectors.SelvstendigArbeidSelector);
  const arbeidsland = useSelector(avklartefaktaSelectors.ArbeidslandKTSelector);
  const ikkeMarginaleArbeidsland: KTObject[] =
    useSelector(avklartefaktaSelectors.IkkeMarginaleArbeidslandKTSelector) || [];
  const vedtakErPending = useSelector(vedtakSelectors.ErPendingSelector);

  const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;
  const erArt11_5 =
    lovvalgsbestemmelseSomSkalVises ===
    MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5;
  const erArt11_3B =
    lovvalgsbestemmelseSomSkalVises ===
    MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3B;
  const harFlereSoknadslandEnnTillatt = MKVUtils.harFlereArbeidslandEnnTillattIVedtak(
    arbeidsland.length,
    behandlingstema,
    lovvalgsbestemmelseSomSkalVises,
  );
  const landMedMottakerinstitusjon = ikkeMarginaleArbeidsland.filter(({ kode }) => kode !== MKV.Koder.landkoder.NO);

  const { control, watch, getValues, handleSubmit, trigger, formState } = useForm({
    context: { behandlingstype, erArt11_5 },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingArbeidTjenestepersonEllerFlyVedtakSchema),
    mode: "onChange",
    defaultValues: {
      vedtakstypebegrunnelse: useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0],
      vedtakstype: useSelector(behandlingsresultatSelectors.VedtakstypeSelector),
      vedtaksbrevFritekst: useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector),
      fritekstSed: "",
      kopiTilArbeidsgiver: true,
      informerUtenlandskTrygdemyndighet: !Utils._isEmpty(informertMyndighetFakta) || erArt11_3B ? true : null,
      mottakerLand: informertMyndighetFakta.subjektID,
      mottakerinstitusjoner: {},
    },
  });
  const {
    vedtaksbrevFritekst,
    fritekstSed,
    kopiTilArbeidsgiver,
    informerUtenlandskTrygdemyndighet,
    mottakerLand,
    kreverMottakerinstitusjon,
  } = watch();
  const formIsValid = formState.isValid;

  const skalSendeSed =
    (erArt11_5 && !!kreverMottakerinstitusjon) || (erArt11_3B && !!informerUtenlandskTrygdemyndighet);

  const skalRegisteropplysningerOppdateres = useRef(true);
  const kontroller = async (data: KontrollData) => {
    if (redigerbart && data.mottatteOpplysningerStatus === "OK" && data.aktivtSteg) {
      const request = {
        behandlingID,
        vedtakstype: getValues("vedtakstype") || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
        behandlingsresultattype: MKV.Koder.behandlinger.behandlingsresultattyper.FASTSATT_LOVVALGSLAND,
        kontrollerSomSkalIgnoreres: data.kopiTilArbeidsgiver
          ? []
          : [MKV.Koder.begrunnelser.kontroll_begrunnelser.OPPHØRT_ARBEIDSGIVER],
        skalRegisteropplysningerOppdateres: skalRegisteropplysningerOppdateres.current,
      };
      skalRegisteropplysningerOppdateres.current = false;
      await kontrollerFerdigbehandling(request);
    }
  };
  const debouncedKontroller = useCallback(Utils._debounce(kontroller, 500), [kontrollerFerdigbehandling]);

  // Kontrollen er et serverkall som skal kjøres når steget blir aktivt og når mottatte opplysninger er lagret.
  useEffect(() => {
    debouncedKontroller({
      aktivtSteg,
      mottatteOpplysningerStatus,
      kopiTilArbeidsgiver: getValues("kopiTilArbeidsgiver"),
    });
    return () => debouncedKontroller.cancel();
  }, [aktivtSteg, mottatteOpplysningerStatus]);

  useEffect(() => () => slettData(), []);

  const pdfDokumenter: (BrevDokumentMetadataType | SedDokumentMetadataType)[] = [
    {
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.INNVILGELSE_YRKESAKTIV,
        mottaker: MKV.Koder.mottakerroller.BRUKER,
        fritekst: vedtaksbrevFritekst,
      },
    },
  ];
  if (skalSendeSed) {
    pdfDokumenter.push({
      sedType: EKV.Koder.sedtyper.A010,
      sedData: { fritekst: fritekstSed },
    });
  }
  if (selvstendigArbeid?.erSelvstendig !== true && kopiTilArbeidsgiver) {
    pdfDokumenter.push({
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.ORIENTERING_TIL_ARBEIDSGIVER_OM_VEDTAK,
        erInnvilgelse: true,
        mottaker: MKV.Koder.mottakerroller.ARBEIDSGIVER,
      },
    });
  }

  const vedKlikkForhandsvis = async () => {
    const gyldig = await trigger();
    if (gyldig) lagreLovvalgsperioder();
    return gyldig;
  };

  const lagMottakerinstitusjoner = (verdier: FieldValues) => {
    if (erArt11_5) {
      return verdier.informerUtenlandskTrygdemyndighet && verdier.mottakerinstitusjon
        ? [verdier.mottakerinstitusjon]
        : [];
    }
    if (erArt11_3B) {
      if (!verdier.informerUtenlandskTrygdemyndighet) return null;
      const perLand: Mottakerinstitusjoner = verdier.mottakerinstitusjoner ?? {};
      return landMedMottakerinstitusjon
        .map(({ kode }) => perLand[kode])
        .filter((institusjon) => institusjon?.kreverMottakerinstitusjon)
        .map((institusjon) => institusjon!.id);
    }
    return null;
  };

  const fattVedtak = async (verdier: FieldValues) => {
    debouncedKontroller.cancel?.();
    await validerMottatteOpplysninger();
    dispatch(
      vedtakOperations.fatt(behandlingID, {
        behandlingsresultatTypeKode: MKV.Koder.behandlinger.behandlingsresultattyper.FASTSATT_LOVVALGSLAND,
        fritekst: verdier.vedtaksbrevFritekst,
        fritekstSed: verdier.fritekstSed,
        kopiTilArbeidsgiver: verdier.kopiTilArbeidsgiver,
        mottakerinstitusjoner: lagMottakerinstitusjoner(verdier),
        vedtakstype: verdier.vedtakstype || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
        nyVurderingBakgrunn: verdier.vedtakstypebegrunnelse,
      }),
    );
  };

  const lovvalgsbestemmelseTerm = KV.kodeTilTerm(lovvalgsbestemmelseSomSkalVises, MKV.Kodekombinasjoner.alleLovvalg);
  const stegErGyldig = redigerbart && formIsValid && !harFeilmeldinger && !harFlereSoknadslandEnnTillatt;

  return (
    <form onSubmit={handleSubmit(fattVedtak)} className="vurderingArbeidTjenestepersonEllerFlyVedtak">
      <Nav.Heading level="1" className="stegvelgertittel">
        {`Omfattet av norsk lovgivning etter ${lovvalgsbestemmelseTerm || "..."}`}
      </Nav.Heading>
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
      {erArt11_5 && (
        <Nav.Row>
          <Nav.Column xs="6">
            <Forms.RadioGroup
              legend="Skal utenlandsk trygdemyndighet informeres?"
              name="informerUtenlandskTrygdemyndighet"
              control={control}
              readOnly={!redigerbart}
            >
              <Nav.HStack gap="space-64">
                <Nav.Radio value={true}>Ja</Nav.Radio>
                <Nav.Radio value={false}>Nei</Nav.Radio>
              </Nav.HStack>
            </Forms.RadioGroup>
          </Nav.Column>
        </Nav.Row>
      )}
      {erArt11_5 && informerUtenlandskTrygdemyndighet && (
        <Nav.Row>
          <Nav.Column xs="6">
            <InformertMyndighetVelger
              control={control}
              redigerbart={redigerbart}
              oppdaterData={oppdaterData}
              slettData={slettData}
              informertMyndighetFakta={informertMyndighetFakta}
            />
            {mottakerLand && (
              <Forms.Mottakerinstitusjonvelger
                key={mottakerLand}
                control={control}
                redigerbart={redigerbart}
                bucType={EKV.Koder.buctyper.legislation.LA_BUC_05}
                landkode={mottakerLand}
                shouldUnregister
              />
            )}
          </Nav.Column>
        </Nav.Row>
      )}
      {erArt11_3B && redigerbart && (
        <Nav.Row>
          <Nav.Column xs="6">
            <Forms.RadioGroup
              legend="Skal utenlandsk trygdemyndighet informeres med SED A010?"
              name="informerUtenlandskTrygdemyndighet"
              control={control}
            >
              <Nav.HStack gap="space-64">
                <Nav.Radio value={true}>Ja</Nav.Radio>
                <Nav.Radio value={false}>Nei</Nav.Radio>
              </Nav.HStack>
            </Forms.RadioGroup>
          </Nav.Column>
        </Nav.Row>
      )}
      {erArt11_3B && informerUtenlandskTrygdemyndighet && (
        <Nav.Row>
          <Nav.Column xs="8">
            {landMedMottakerinstitusjon.map(({ kode, term }) => (
              <Forms.Mottakerinstitusjonvelger
                key={kode}
                control={control}
                redigerbart={redigerbart}
                bucType={EKV.Koder.buctyper.legislation.LA_BUC_05}
                landkode={kode}
                name={`mottakerinstitusjoner.${kode}.id`}
                kreverFeltnavn={`mottakerinstitusjoner.${kode}.kreverMottakerinstitusjon`}
                label={`Velg institusjon i ${term} som skal motta SED`}
                shouldUnregister
              />
            ))}
          </Nav.Column>
        </Nav.Row>
      )}
      {redigerbart && skalSendeSed && (
        <Nav.Row className="fritekstSed">
          <Nav.Column xs="8">
            <Forms.Textarea
              name="fritekstSed"
              control={control}
              label="Ytterligere informasjon til SED (valgfri)"
              maxLength={500}
            />
          </Nav.Column>
        </Nav.Row>
      )}
      {redigerbart && skalViseSendOrienteringsbrev(sakstype, behandlingstema) && (
        <Forms.Checkbox
          name="kopiTilArbeidsgiver"
          control={control}
          label="Send orienteringsbrev til arbeidsgiver/virksomhet"
          onChange={(event) =>
            debouncedKontroller({ aktivtSteg, mottatteOpplysningerStatus, kopiTilArbeidsgiver: event.target.checked })
          }
        />
      )}
      <Nav.Row>
        <Nav.Column xs="8">
          {stegErGyldig && (
            <Dokumentliste
              behandlingID={behandlingID}
              dokumenter={pdfDokumenter}
              validateOnClick={vedKlikkForhandsvis}
            />
          )}
        </Nav.Column>
      </Nav.Row>
      {harFlereSoknadslandEnnTillatt && (
        <Nav.Alert variant="error">Det er kun tillatt med ett arbeidsland i vedtaket.</Nav.Alert>
      )}
      {erNyVurdering && redigerbart && (
        <Nav.Alert variant="info">{KV.Koder.AlertstripeTekst.NY_VURDERING_MEDL_TEKST}</Nav.Alert>
      )}
      <Mui.StegKnapper
        bekreftKnappProps={{
          loading: vedtakErPending,
          disabled: !stegErGyldig || vedtakErPending,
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

export default VurderingArbeidTjenestepersonEllerFlyVedtak;
