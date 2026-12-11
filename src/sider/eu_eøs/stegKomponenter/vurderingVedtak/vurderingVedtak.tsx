import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useAsyncCallbackState, useDispatch } from "../../../../hooks";
// @ts-expect-error generisk beskrivelse
import * as EKV from "eessi-kodeverk";
import MKV, { MKVUtils } from "../../../../melosyskodeverk";
import * as KV from "../../../../kodeverk";
import * as Nav from "../../../../navFrontend";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Utils from "../../../../utils";
import { avklartefaktaSelectors } from "../../../../ducks/avklartefakta";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { vedtakOperations } from "../../../../ducks/vedtak";
import { fagsakSelectors } from "../../../../ducks/fagsaker";
import { flytSelectors } from "../../../../ducks/flyt";
import { skalViseIngenFlyt } from "../../../../url";
import Dokumentliste, {
  BrevDokumentMetadataType,
  SedDokumentMetadataType,
} from "../../../../felleskomponenter/dokumentliste";
import LabelMedHjelpetekst from "../../../../felleskomponenter/labelMedHjelpetekst";
import { NY_VURDERING_BAKGRUNN_HJELPETEKST } from "../../../ikkeYrkesaktiv/stegKomponenter/vurderingVedtak/tekster";
import VurderingVedtakSchema from "./vurderingVedtakSchema";
import { VEDTAKSBREV_FRITEKST_MAKS_BYTES } from "../vedtaksbrevFritekstSchema";
import "./vurderingVedtak.less";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import * as Api from "../../../../services/api";
import { KTObject } from "@navikt/melosys-kodeverk";
import { kontrollOperations } from "../../../../ducks/kontroll";
import { lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import EnkeltDato from "../../../../felleskomponenter/enkeltDato";
import { VurderingYrkesaktivitetTyper, VurderingYrkesgruppeTyper } from "../../../../kodeverk/koder";
import { useFeatureToggle } from "../../../../featuretoggle";
import { MELOSYS_PENSJONIST, MELOSYS_PENSJONIST_EØS } from "../../../../featuretoggle/toggleNavn";

const { FO_883_2004_ART11_3A } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;
const { FO_883_2004_ART11_4_1 } = MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004;
const { KONV_EFTA_STORBRITANNIA_ART13_3A } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia;
const { KONV_EFTA_STORBRITANNIA_ART13_4_1 } =
  MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_konv_efta_storbritannia;
const { EU_EOS } = MKV.Koder.sakstyper;
const { FØRSTEGANGSVEDTAK } = MKV.Koder.vedtakstyper;
const { FASTSATT_LOVVALGSLAND } = MKV.Koder.behandlinger.behandlingsresultattyper;
const {
  UTSENDT_ARBEIDSTAKER,
  UTSENDT_SELVSTENDIG,
  ARBEID_FLERE_LAND,
  ARBEID_TJENESTEPERSON_ELLER_FLY,
  BESLUTNING_LOVVALG_NORGE,
} = MKV.Koder.behandlinger.behandlingstema;
const { LA_BUC_04, LA_BUC_05 } = EKV.Koder.buctyper.legislation;

const finnSedMottakerLand = (
  arbeidsland: KTObject[],
  bostedsland: KTObject,
  lovvalgsbestemmelse: string,
  tilleggBestemmelse: string,
) => {
  if (lovvalgsbestemmelse === FO_883_2004_ART11_3A && tilleggBestemmelse === FO_883_2004_ART11_4_1) {
    return bostedsland.kode;
  }
  if (
    lovvalgsbestemmelse === KONV_EFTA_STORBRITANNIA_ART13_3A &&
    tilleggBestemmelse === KONV_EFTA_STORBRITANNIA_ART13_4_1
  ) {
    return bostedsland.kode;
  }
  return arbeidsland[0]?.kode;
};

const skalViseSendOrienteringsbrev = (
  sakstype: string,
  behandlingstema: string,
  erArtikkel11_4: boolean,
  erSelvstendigNaeringsdrivende: boolean,
) =>
  !erArtikkel11_4 &&
  sakstype === EU_EOS &&
  [UTSENDT_ARBEIDSTAKER, ARBEID_TJENESTEPERSON_ELLER_FLY].includes(behandlingstema) &&
  !erSelvstendigNaeringsdrivende;

const skalViseMottakerinstitusjoner = (
  sakstype: string,
  sakstema: string,
  behandlingstema: string,
  behandlingstype: string,
  erPensjonistToggleEnabled?: boolean,
  erPensjonistToggleEnabled_EØS?: boolean,
) => {
  return (
    sakstype === EU_EOS &&
    [UTSENDT_ARBEIDSTAKER, UTSENDT_SELVSTENDIG, ARBEID_FLERE_LAND, ARBEID_TJENESTEPERSON_ELLER_FLY].includes(
      behandlingstema,
    ) &&
    !skalViseIngenFlyt(
      sakstype,
      sakstema,
      behandlingstema,
      behandlingstype,
      erPensjonistToggleEnabled,
      erPensjonistToggleEnabled_EØS,
    )
  );
};

interface VurderingVedtakProps {
  tilbake: () => void;
  redigerbart: boolean;
  erArtikkel11_4: boolean;
  lagPdfDokumenter: (skjemaverdier: FieldValues) => (BrevDokumentMetadataType | SedDokumentMetadataType)[];
  harFeilmeldinger: boolean;
  aktivtSteg?: boolean;
  validerMottatteOpplysninger: () => Promise<void>;
  /** Usann når lovvalgsbestemmelse og -periode vises i periodesteget. */
  visPeriode?: boolean;
}

function VurderingVedtak({
  redigerbart,
  tilbake,
  lagPdfDokumenter,
  harFeilmeldinger,
  aktivtSteg = false,
  validerMottatteOpplysninger,
  erArtikkel11_4,
  visPeriode = true,
}: VurderingVedtakProps) {
  const dispatch = useDispatch();
  const [vedtakPending, setVedtakPending] = useState(false);
  const oppdaterFørKontroll = useRef(true);

  const lovvalgsperiode = useSelector(lovvalgsperioderSelectors.LovvalgsperiodeSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const arbeidsland = useSelector(avklartefaktaSelectors.ArbeidslandKTSelector);
  const bostedsland = useSelector(avklartefaktaSelectors.BostedslandSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const erSelvstendigNaeringsdrivende =
    useSelector(avklartefaktaSelectors.YrkesaktivitetSelector) ===
    VurderingYrkesaktivitetTyper.SELVSTENDIG_NAERINGSDRIVENDE;
  const erSokkelSkip =
    useSelector(avklartefaktaSelectors.YrkesgruppeSelector) === VurderingYrkesgruppeTyper.SOKKEL_ELLER_SKIP;
  const sakstype = useSelector(fagsakSelectors.SakstypeKodeSelector);
  const sakstema = useSelector(fagsakSelectors.SakstemaKodeSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const erArtikkel114Eller134 = useSelector(flytSelectors.ErIArtikkel114Eller134FlytSelector);
  const mottatteOpplysningerStatus = useSelector(
    mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector,
  ) as string;
  const erPensjonistToggleEnabled = useFeatureToggle(MELOSYS_PENSJONIST);
  const erPensjonistEØSToggleEnabled = useFeatureToggle(MELOSYS_PENSJONIST_EØS);
  const visMottakerinstitusjoner = skalViseMottakerinstitusjoner(
    sakstype,
    sakstema,
    behandlingstema,
    behandlingstype,
    erPensjonistToggleEnabled,
    erPensjonistEØSToggleEnabled,
  );

  const [erBucAapen] = useAsyncCallbackState(
    async () => (behandlingstema === BESLUTNING_LOVVALG_NORGE ? Api.Kontroll.erBucAapen(behandlingID) : true),
    true,
    [],
  );

  const { control, watch, getValues, handleSubmit, formState } = useForm({
    context: { behandlingstype, bestemmelse: lovvalgsperiode?.lovvalgsbestemmelse },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(VurderingVedtakSchema),
    mode: "onChange",
    defaultValues: {
      vedtakstypebegrunnelse: useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0],
      vedtaksbrevFritekst: useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector),
      kopiTilArbeidsgiver: false,
      fritekstSed: null,
    },
  });
  const skjemaverdier = watch();
  const formIsValid = formState.isValid;

  async function kontroller(data: {
    aktivtSteg: boolean;
    kopiTilArbeidsgiver: boolean;
    mottatteOpplysningerStatus: string;
  }) {
    if (redigerbart && data.mottatteOpplysningerStatus === "OK" && data.aktivtSteg) {
      setVedtakPending(true);
      const request = {
        behandlingID,
        vedtakstype: FØRSTEGANGSVEDTAK,
        behandlingsresultattype: FASTSATT_LOVVALGSLAND,
        kontrollerSomSkalIgnoreres: data.kopiTilArbeidsgiver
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

  // Kontrollen er et serverkall som skal kjøres når steget blir aktivt, når mottatte opplysninger er lagret,
  // og når skjemaet blir gyldig.
  useEffect(() => {
    debouncedKontrollerBehandling({
      aktivtSteg,
      kopiTilArbeidsgiver: getValues("kopiTilArbeidsgiver"),
      mottatteOpplysningerStatus,
    });
    return () => debouncedKontrollerBehandling.cancel();
  }, [redigerbart, formIsValid, aktivtSteg, mottatteOpplysningerStatus]);

  const fattVedtak = async (verdier: FieldValues) => {
    // Cancel any pending debounced kontroll to prevent concurrent HTTP requests
    // that race with vedtak/fatt on SaksopplysningKilde entities
    debouncedKontrollerBehandling.cancel?.();

    setVedtakPending(true);

    validerMottatteOpplysninger()
      .then(() => {
        const vedtakRequest = {
          behandlingsresultatTypeKode: FASTSATT_LOVVALGSLAND,
          vedtakstype: FØRSTEGANGSVEDTAK,
          fritekst: verdier.vedtaksbrevFritekst,
          begrunnelseFritekst: verdier.vedtaksbrevFritekst,
          fritekstSed: verdier.fritekstSed,
          kopiTilArbeidsgiver: verdier.kopiTilArbeidsgiver,
          mottakerinstitusjoner: visMottakerinstitusjoner ? [verdier.mottakerinstitusjon] : [],
          nyVurderingBakgrunn: verdier.vedtakstypebegrunnelse,
        };
        dispatch(vedtakOperations.fatt(behandlingID, vedtakRequest)).then((res) => {
          if (res.data?.data?.error) {
            setVedtakPending(false);
          }
        });
      })
      .catch(() => setVedtakPending(false));
  };

  const { fomDato, tomDato, lovvalgsbestemmelse, tilleggBestemmelse } = lovvalgsperiode;
  const erArtikkel113 = lovvalgsbestemmelse === FO_883_2004_ART11_3A;

  const sedMottakerLand = finnSedMottakerLand(arbeidsland, bostedsland || {}, lovvalgsbestemmelse, tilleggBestemmelse);
  const flereSoknadslandEnnTillatt = arbeidsland.length > 1 && !MKVUtils.kanHaFlereSoknadsland(behandlingstema);
  const stegErGyldig = redigerbart && formIsValid && !harFeilmeldinger && !flereSoknadslandEnnTillatt;
  const bucLukketOgLovvalgNorge = !erBucAapen && behandlingstema === BESLUTNING_LOVVALG_NORGE;
  const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;

  const lovvalgsbestemmelseKT = MKVUtils.lovvalgsbestemmelseTilObjekt(lovvalgsbestemmelse);
  const tilleggBestemmelseKT = MKVUtils.lovvalgsbestemmelseTilObjekt(tilleggBestemmelse);
  const maksAntallTegn = MKVUtils.erStorbritanniaKonvBestemmelse(lovvalgsbestemmelse) ? 500 - 38 : 500;
  const pdfDokumenter = lagPdfDokumenter(skjemaverdier)
    .filter((dokument) => !(bucLukketOgLovvalgNorge && "sedType" in dokument))
    .map((dokument) =>
      "dokumentData" in dokument
        ? {
            ...dokument,
            dokumentData: {
              ...dokument.dokumentData,
              nyVurderingBakgrunn: skjemaverdier.vedtakstypebegrunnelse,
              begrunnelseFritekst: skjemaverdier.vedtaksbrevFritekst,
            },
          }
        : dokument,
    );
  const skalViseFritekstSed = !(bucLukketOgLovvalgNorge || (erSokkelSkip && erArtikkel113));

  return (
    <div className="vedtak">
      <Nav.Heading level="1" className="stegvelgertittel">
        Omfattet av norsk trygdelovgivning
      </Nav.Heading>
      <div>
        {visPeriode && (
          <Nav.Row>
            <Nav.Column xs="4">
              <Nav.BodyLong weight="semibold" size="small">
                Lovvalgsperiode
              </Nav.BodyLong>
              <EnkeltDato dato={fomDato} />
              &nbsp;-&nbsp;
              <EnkeltDato dato={tomDato} />
            </Nav.Column>
            <Nav.Column xs="4">
              <Nav.BodyLong weight="semibold" size="small">
                Lovvalgsbestemmelse
              </Nav.BodyLong>
              {lovvalgsbestemmelseKT?.term}
            </Nav.Column>
            <Nav.Column xs="4">
              <Nav.BodyLong weight="semibold" size="small">
                Tilleggsbestemmelse
              </Nav.BodyLong>
              {tilleggBestemmelseKT?.term}
            </Nav.Column>
          </Nav.Row>
        )}
        {erNyVurdering && (
          <Nav.Row className="vedtaksType">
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
          <Nav.Column xs="7">
            <Forms.Textarea
              name="vedtaksbrevFritekst"
              control={control}
              label="Fritekstfelt til begrunnelse"
              maxLength={Utils.streng.maxLengthForBytegrense(
                skjemaverdier.vedtaksbrevFritekst,
                VEDTAKSBREV_FRITEKST_MAKS_BYTES,
              )}
              readOnly={!redigerbart}
            />
          </Nav.Column>
        </Nav.Row>
        {skalViseFritekstSed && (
          <Nav.Row className="fritekstSed">
            <Nav.Column xs="7">
              <Forms.Textarea
                label="Ytterligere informasjon til SED (valgfri)"
                name="fritekstSed"
                control={control}
                readOnly={!redigerbart}
                maxLength={maksAntallTegn}
              />
            </Nav.Column>
          </Nav.Row>
        )}
        {visMottakerinstitusjoner && sedMottakerLand && (
          <Nav.Row className="mottakerinstitusjoner">
            <Nav.Column xs="7">
              <Forms.Mottakerinstitusjonvelger
                control={control}
                redigerbart={redigerbart}
                landkode={sedMottakerLand}
                bucType={erArtikkel114Eller134 ? LA_BUC_05 : LA_BUC_04}
              />
            </Nav.Column>
          </Nav.Row>
        )}
        {redigerbart &&
          skalViseSendOrienteringsbrev(sakstype, behandlingstema, erArtikkel11_4, erSelvstendigNaeringsdrivende) && (
            <Forms.Checkbox
              name="kopiTilArbeidsgiver"
              control={control}
              label="Send orienteringsbrev til arbeidsgiver/virksomhet"
              onChange={(event) =>
                debouncedKontrollerBehandling({
                  aktivtSteg,
                  kopiTilArbeidsgiver: event.target.checked,
                  mottatteOpplysningerStatus,
                })
              }
            />
          )}
        <Nav.Row>
          <Nav.Column xs="7">
            {stegErGyldig && <Dokumentliste behandlingID={behandlingID} dokumenter={pdfDokumenter} />}
          </Nav.Column>
        </Nav.Row>
        {flereSoknadslandEnnTillatt && (
          <Nav.Alert variant="error">Det er kun tillatt med ett arbeidsland i vedtaket.</Nav.Alert>
        )}
        {erNyVurdering && redigerbart && (
          <Nav.Alert variant="info">{KV.Koder.AlertstripeTekst.NY_VURDERING_MEDL_TEKST}</Nav.Alert>
        )}
        <Nav.Row>
          <Nav.Column xs="6" className="fane__fot">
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
    </div>
  );
}

export default VurderingVedtak;
