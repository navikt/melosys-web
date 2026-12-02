import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
import MKV from "../../../melosyskodeverk";

import * as KV from "../../../kodeverk";
import * as Nav from "../../../navFrontend";
import * as Forms from "../../../felleskomponenter/forms";
import * as Mui from "../../../felleskomponenter/ui";
import * as Utils from "../../../utils";
import { useDispatch } from "../../../hooks";

import { vilkarSelectors } from "../../../ducks/vilkar";
import { behandlingerSelectors } from "../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../ducks/behandlingsresultat";
import { kontrollerFerdigbehandling } from "../../../ducks/kontroll/operations";
import { fagsakSelectors } from "../../../ducks/fagsaker";
import { vedtakOperations } from "../../../ducks/vedtak";
import { mottatteOpplysningerSelectors } from "../../../ducks/mottatteOpplysninger";
import Begrunnelser from "../../../felleskomponenter/begrunnelser";
import Dokumentliste, { BrevDokumentMetadataType } from "../../../felleskomponenter/dokumentliste";
import LabelMedHjelpetekst from "../../../felleskomponenter/labelMedHjelpetekst";
import { NY_VURDERING_BAKGRUNN_HJELPETEKST } from "../../ikkeYrkesaktiv/stegKomponenter/vurderingVedtak/tekster";

import VurderingAvslagArtikkel12Og16Schema from "./vurderingAvslag12_x_og_16Schema";
import { VEDTAKSBREV_FRITEKST_MAKS_BYTES } from "./vedtaksbrevFritekstSchema";
import { VurderingYrkesaktivitetTyper } from "../../../kodeverk/koder";
import { avklartefaktaSelectors } from "../../../ducks/avklartefakta";

const skalViseSendOrienteringsbrev = (sakstype: string, behandlingstema: string, erNyVurdering: boolean) =>
  !erNyVurdering &&
  sakstype === MKV.Koder.sakstyper.EU_EOS &&
  [
    MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER,
    MKV.Koder.behandlinger.behandlingstema.ARBEID_TJENESTEPERSON_ELLER_FLY,
  ].includes(behandlingstema);

interface KontrollData {
  aktivtSteg: boolean;
  mottatteOpplysningerStatus: string;
  kopiTilArbeidsgiver: boolean;
  vedtakstype?: string;
}

interface VurderingAvslag12_x_og_16Props {
  redigerbart?: boolean;
  harFeilmeldinger: boolean;
  tilbake: () => void;
  validerMottatteOpplysninger: () => Promise<unknown>;
  aktivtSteg?: boolean;
}

function VurderingAvslag12_x_og_16({
  redigerbart = true,
  harFeilmeldinger,
  tilbake,
  validerMottatteOpplysninger,
  aktivtSteg = false,
}: VurderingAvslag12_x_og_16Props) {
  const dispatch = useDispatch();
  const valgte_utsendt_arbeidstaker_begrunnelser = useSelector(vilkarSelectors.Artikkel12_1BegrunnelserSelector);
  const valgte_utsendt_naeringsdrivende_begrunnelser = useSelector(vilkarSelectors.Artikkel12_2BegrunnelserSelector);
  const valgte_art_16_1_begrunnelser = useSelector(vilkarSelectors.Artikkel16_1BegrunnelserSelector);
  const art16_1_fritekst = useSelector(vilkarSelectors.Artikkel16_1FritekstSelector) ?? "";
  const vilkarBegrunnelser = useSelector(vilkarSelectors.VilkarBegrunnelserSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const sakstype = useSelector(fagsakSelectors.SakstypeKodeSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const mottatteOpplysningerStatus = useSelector(mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector);
  const erSelvstendigNaeringsdrivende =
    useSelector(avklartefaktaSelectors.YrkesaktivitetSelector) ===
    VurderingYrkesaktivitetTyper.SELVSTENDIG_NAERINGSDRIVENDE;
  const [vedtakPending, setVedtakPending] = useState(false);

  const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;

  const { control, watch, formState } = useForm({
    context: { behandlingstype },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingAvslagArtikkel12Og16Schema),
    mode: "onChange",
    defaultValues: {
      vedtakstypebegrunnelse: useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0],
      vedtakstype: useSelector(behandlingsresultatSelectors.VedtakstypeSelector),
      vedtaksbrevFritekst: useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector),
      kopiTilArbeidsgiver: false,
    },
  });
  const { vedtaksbrevFritekst, vedtakstypebegrunnelse, vedtakstype, kopiTilArbeidsgiver } = watch();

  const pdfDokumenter: BrevDokumentMetadataType[] = [
    {
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.AVSLAG_YRKESAKTIV,
        mottaker: MKV.Koder.mottakerroller.BRUKER,
        fritekst: vedtaksbrevFritekst,
      },
    },
  ];

  if (!erNyVurdering && kopiTilArbeidsgiver && !erSelvstendigNaeringsdrivende) {
    pdfDokumenter.push({
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.ORIENTERING_TIL_ARBEIDSGIVER_OM_VEDTAK,
        erInnvilgelse: false,
        mottaker: MKV.Koder.mottakerroller.ARBEIDSGIVER,
      },
    });
  } else if (!erNyVurdering && kopiTilArbeidsgiver) {
    pdfDokumenter.push({
      dokumentData: {
        produserbardokument: MKV.Koder.brev.produserbaredokumenter.AVSLAG_ARBEIDSGIVER,
        mottaker: MKV.Koder.mottakerroller.ARBEIDSGIVER,
      },
    });
  }

  const muligeVirksomhetBegrunnelser = [
    ...MKV.KTObjects.begrunnelser.normalt_virksomhet_begrunnelser,
    ...MKV.KTObjects.begrunnelser.vesentlig_virksomhet_begrunnelser,
    ...MKV.KTObjects.begrunnelser.forutgaaende_medl_begrunnelser,
    ...MKV.KTObjects.begrunnelser.bosted,
  ];

  const kontrollerBehandling = (data: KontrollData) => {
    if (redigerbart && data.aktivtSteg && data.mottatteOpplysningerStatus === "OK") {
      dispatch(
        kontrollerFerdigbehandling({
          behandlingID,
          vedtakstype: data.vedtakstype || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
          behandlingsresultattype: MKV.Koder.behandlinger.behandlingsresultattyper.FASTSATT_LOVVALGSLAND,
          kontrollerSomSkalIgnoreres: data.kopiTilArbeidsgiver
            ? []
            : [MKV.Koder.begrunnelser.kontroll_begrunnelser.OPPHØRT_ARBEIDSGIVER],
          skalRegisteropplysningerOppdateres: false,
        }),
      );
    }
  };
  const debouncedKontrollerBehandling = useCallback(Utils._debounce(kontrollerBehandling, 500), []);

  useEffect(() => {
    debouncedKontrollerBehandling({ aktivtSteg, mottatteOpplysningerStatus, kopiTilArbeidsgiver, vedtakstype });
    return () => debouncedKontrollerBehandling.cancel?.();
  }, [kopiTilArbeidsgiver, mottatteOpplysningerStatus, aktivtSteg]);

  const stegErGyldig = redigerbart && formState.isValid && !harFeilmeldinger;

  const avslaa = () => {
    debouncedKontrollerBehandling.cancel?.();

    const { UTSENDT_ARBEIDSTAKER, UTSENDT_SELVSTENDIG } = MKV.Koder.behandlinger.behandlingstema;
    const { FASTSATT_LOVVALGSLAND, AVSLAG_SØKNAD } = MKV.Koder.behandlinger.behandlingsresultattyper;
    const behandlingsresultatTypeKode =
      behandlingstema === UTSENDT_ARBEIDSTAKER || behandlingstema === UTSENDT_SELVSTENDIG
        ? AVSLAG_SØKNAD
        : FASTSATT_LOVVALGSLAND;

    setVedtakPending(true);

    validerMottatteOpplysninger()
      .then(() =>
        dispatch(
          vedtakOperations.fatt(behandlingID, {
            behandlingsresultatTypeKode,
            fritekst: vedtaksbrevFritekst,
            fritekstSed: null,
            kopiTilArbeidsgiver,
            mottakerinstitusjoner: null,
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

  return (
    <div>
      <Nav.Heading level="1" className="stegvelgertittel">
        Avslag
      </Nav.Heading>
      {valgte_utsendt_arbeidstaker_begrunnelser.length > 0 && (
        <Begrunnelser
          label="Søkeren fyller ikke kriteriene for artikkel 12. nr. 1:"
          valgteBegrunnelser={[...valgte_utsendt_arbeidstaker_begrunnelser, ...vilkarBegrunnelser]}
          muligeBegrunnelser={[
            ...MKV.KTObjects.begrunnelser.utsendt_arbeidstaker_begrunnelser,
            ...muligeVirksomhetBegrunnelser,
          ]}
        />
      )}
      {valgte_utsendt_naeringsdrivende_begrunnelser.length > 0 && (
        <Begrunnelser
          label="Søkeren fyller ikke kriteriene for artikkel 12, nr. 2:"
          valgteBegrunnelser={[...valgte_utsendt_naeringsdrivende_begrunnelser, ...vilkarBegrunnelser]}
          muligeBegrunnelser={[
            ...MKV.KTObjects.begrunnelser.utsendt_naeringsdrivende_begrunnelser,
            ...muligeVirksomhetBegrunnelser,
          ]}
        />
      )}
      {(valgte_art_16_1_begrunnelser.length > 0 || art16_1_fritekst) && (
        <Begrunnelser
          label="Søkeren fyller ikke kriteriene for artikkel 16, nr. 1:"
          valgteBegrunnelser={valgte_art_16_1_begrunnelser}
          muligeBegrunnelser={MKV.KTObjects.begrunnelser.avslag_anmodning_begrunnelser}
          fritekst={art16_1_fritekst}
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
      <Nav.Row>
        <Nav.Column xs="8">
          <Forms.Textarea
            name="vedtaksbrevFritekst"
            label="Fritekst til begrunnelse"
            readOnly={!redigerbart}
            maxLength={Utils.streng.maxLengthForBytegrense(vedtaksbrevFritekst, VEDTAKSBREV_FRITEKST_MAKS_BYTES)}
            control={control}
          />
        </Nav.Column>
      </Nav.Row>
      {redigerbart && skalViseSendOrienteringsbrev(sakstype, behandlingstema, erNyVurdering) && (
        <Forms.Checkbox
          name="kopiTilArbeidsgiver"
          label="Send orienteringsbrev til arbeidsgiver/virksomhet"
          control={control}
        />
      )}
      {stegErGyldig && <Dokumentliste behandlingID={behandlingID} dokumenter={pdfDokumenter} />}
      {erNyVurdering && redigerbart && (
        <Nav.Alert variant="info">{KV.Koder.AlertstripeTekst.NY_VURDERING_MEDL_TEKST}</Nav.Alert>
      )}
      <Mui.StegKnapper
        bekreftTekst="Fatt vedtak"
        bekreftKnappProps={{
          loading: vedtakPending,
          disabled: !stegErGyldig,
          onClick: avslaa,
        }}
        tilbakeKnappProps={{
          onClick: tilbake,
          disabled: !redigerbart,
        }}
      />
    </div>
  );
}

export default VurderingAvslag12_x_og_16;
