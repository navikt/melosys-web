import * as Nav from "../../../../../navFrontend";
import * as Mui from "../../../../../felleskomponenter/ui";
import MKV from "../../../../../melosyskodeverk";
import * as Forms from "../../../../../felleskomponenter/forms";
import "./vurderingBekreftelse.less";
import * as Api from "../../../../../services/api";
import * as Utils from "../../../../../utils";

import { useSelector } from "react-redux";
import { redigerbartSelectors } from "../../../../../ducks/redigerbart";
import Dokumentliste from "../../../../../felleskomponenter/dokumentliste";
import { behandlingerSelectors } from "../../../../../ducks/behandlinger";
import { FieldValues, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { behandlingsresultatSelectors } from "../../../../../ducks/behandlingsresultat";
import vurdering_bekreftelse, { FRITEKST_INNLEDNING, STANDARD_INNLEDNING } from "./vurderingBekreftelseSchema";
import { vedtaksbrevFritekstSchema } from "../../../stegKomponenter/vedtaksbrevFritekstSchema";
import { VedtaksbrevFritekstTeller } from "../../../stegKomponenter/vedtaksbrevFritekstTeller";
import { Betalingsvalg } from "../../../../ftrl/saksbehandling/stegKomponenter/vurderingVedtak/betalingsvalg/betalingsvalg";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fagsakSelectors } from "../../../../../ducks/fagsaker";
import { useDispatch } from "../../../../../hooks";
import { tilForsiden } from "../../../../../ducks/navigering/operations";
import { KTObject } from "@navikt/melosys-kodeverk";
import FullmaktForTrygdeavgiftConfirmationPanel from "../../../../../felleskomponenter/fullmaktForTrygdeavgiftConfirmationPanel/fullmaktForTrygdeavgiftConfirmationPanel";
import { feiletResponsSelectors } from "../../../../../ducks/feiletRespons";
import { kontrollOperations, kontrollSelectors } from "../../../../../ducks/kontroll";
import { ThunkDispatch } from "redux-thunk";
import { RootState } from "AppTypes";
import { Action } from "redux";
import { vedtakOperations } from "../../../../../ducks/vedtak";
import { mottatteOpplysningerSelectors } from "../../../../../ducks/mottatteOpplysninger";
import { helseutgiftDekkesPeriodeSelector } from "../../../../../ducks/helseutgiftdekkesperiode";
import { utledVedtakstype } from "../../../../../domeneUtils/vedtakstype/utledVedtakstype";

const { FULLMEKTIG } = MKV.Koder.aktoersroller;
const { TRYGDEAVGIFT_BETALES_TIL_NAV, TRYGDEAVGIFT_BETALES_TIL_NAV_OG_SKATT } = MKV.Koder.trygdeavgiftmottaker;
const { FASTSATT_TRYGDEAVGIFT } = MKV.Koder.behandlinger.behandlingsresultattyper;

const komponentDispatch = (dispatch: ThunkDispatch<RootState, unknown, Action>) => ({
  kontrollerFerdigbehandling: (data: Api.Kontroll.FerdigbehandlingKontrollData) =>
    dispatch(kontrollOperations.kontrollerFerdigbehandling(data)),
  fattVedtak: (behandlingID: number, body: Api.Saksflyt.Vedtak.FattVedtakFTRLReqDto) =>
    dispatch(vedtakOperations.fatt(behandlingID, body)),
});
type PdfDokumentData = {
  dokumentData: {
    produserbardokument: any;
    mottaker: any;
    innledningFritekst?: string;
    trygdeavgiftFritekst?: string;
  };
};

interface Props {
  tilbake: () => void;
  aktivtSteg: boolean;
}

const { FØRSTEGANG } = MKV.Koder.behandlinger.behandlingstyper;
const { PENSJONIST } = MKV.Koder.behandlinger.behandlingstema;

function VurderingBekreftelse({ tilbake, aktivtSteg }: Props) {
  const redigerbart = useSelector(redigerbartSelectors.RedigerbartSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const saksnummer = useSelector(fagsakSelectors.SaksnummerSelector);
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const [fakturamottaker, setFakturamottaker] = useState<string | undefined>(undefined);
  const [fullmektigErFakturamottaker, setFullmektigErFakturamottaker] = useState(false);
  const [harBekreftetFullmaktForTrygdeavgift, setHarBekreftetFullmaktForTrygdeavgift] = useState(false);
  const feilmeldinger = useSelector(feiletResponsSelectors.FeilmeldingerSelector);
  const kontrollfeil = useSelector(kontrollSelectors.KontrollFeilSelector);
  const mottatteOpplysningerStatus = useSelector(mottatteOpplysningerSelectors.MottatteOpplysningerStatusSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);

  const erFørstegang = behandlingstype === FØRSTEGANG;
  const erPensjonist = behandlingstema === PENSJONIST;

  const lagretVedtakstype = useSelector(behandlingsresultatSelectors.VedtakstypeSelector);
  const vedtakstype = utledVedtakstype(lagretVedtakstype, behandlingstype);

  const dispatch = useDispatch();
  const { kontrollerFerdigbehandling } = komponentDispatch(dispatch);
  const [betalingsvalg, setBetalingsvalg] = useState(MKV.Koder.betalingstype.TREKK);
  const [pdfDokumenter, setPdfDokumenter] = useState<PdfDokumentData[]>([]);
  const [vedtakPending, setVedtakPending] = useState(false);
  const [trygdeavgiftMottaker, setTrygdeavgiftMottaker] = useState<KTObject | undefined>(undefined);
  const mottakerErNav =
    trygdeavgiftMottaker?.kode === TRYGDEAVGIFT_BETALES_TIL_NAV ||
    trygdeavgiftMottaker?.kode === TRYGDEAVGIFT_BETALES_TIL_NAV_OG_SKATT;

  const erRedigerbarBetalingsvalg = erFørstegang && erPensjonist && redigerbart;

  const helseutgiftDekkesPeriodeData = useSelector(
    helseutgiftDekkesPeriodeSelector.HelseutgiftDekkesPeriodeSelector,
  ).data;
  const foersteHelseutgiftDekkesPeriode = Array.isArray(helseutgiftDekkesPeriodeData)
    ? helseutgiftDekkesPeriodeData[0]
    : undefined;
  const helseutgiftDekkesPeriode = {
    fom: foersteHelseutgiftDekkesPeriode?.fomDato ?? "",
    tom: foersteHelseutgiftDekkesPeriode?.tomDato ?? "",
  };

  const harHelseutgiftDekkesPeriodeFraTidligereÅr =
    new Date(helseutgiftDekkesPeriode.fom).getFullYear() < new Date().getFullYear();

  const lagretInnledningFritekstFraStore = useSelector(behandlingsresultatSelectors.InnledningFritekstSelector);
  const lagretTrygdeavgiftFritekst = useSelector(behandlingsresultatSelectors.TrygdeavgiftFritekstSelector);
  const lagretBegrunnelseFritekst = useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector);
  // Fritekst om trygdeavgift ble tidligere lagret som begrunnelse, og kan fortsatt ligge der.
  const lagretTrygdeavgiftFritekstFraStore = lagretTrygdeavgiftFritekst ?? lagretBegrunnelseFritekst;
  const [lagretInnledning, setLagretInnledning] = useState(lagretInnledningFritekstFraStore || "");
  const [lagretTrygdeavgift, setLagretTrygdeavgift] = useState(lagretTrygdeavgiftFritekstFraStore || "");
  const vedtakPendingRef = useRef(false);

  const stegErGyldig = Utils._isEmpty(feilmeldinger) && Utils._isEmpty(kontrollfeil);
  let oppdaterFørKontroll = true;

  const {
    watch,
    control,
    formState: { isValid: formIsValid },
  } = useForm({
    resolver: yupResolver<FieldValues, unknown, FieldValues>(vurdering_bekreftelse),
    mode: "all",
    defaultValues: {
      innledningValg: lagretInnledningFritekstFraStore ? FRITEKST_INNLEDNING : STANDARD_INNLEDNING,
      innledningFritekst: lagretInnledningFritekstFraStore || "",
      trygdeavgiftFritekst: lagretTrygdeavgiftFritekstFraStore || "",
    } as FieldValues,
  });

  const formValues = watch();
  const erFritekstInnledning = formValues.innledningValg === FRITEKST_INNLEDNING;
  const innledningFritekstTilBrev = erFritekstInnledning ? (formValues.innledningFritekst ?? "") : "";
  const hentBetalingsvalg = async () => {
    const fagsakDto = await Api.Fagsaker.fagsak.hent(saksnummer);

    if (fagsakDto.betalingsvalg) {
      setBetalingsvalg(fagsakDto.betalingsvalg.kode);
    }
  };

  useEffect(() => {
    if (aktivtSteg) {
      hentTrygdeavgiftMottaker();
      hentPdfDokumenter();
      hentBetalingsvalg();
      hentFakturamottaker();
    }
  }, [aktivtSteg]);

  const hentFakturamottaker = () => {
    Api.Fagsaker.aktoer
      .hent(saksnummer, FULLMEKTIG)
      .then((res) => {
        if (res.length > 0) {
          setFullmektigErFakturamottaker(true);
        } else {
          setFullmektigErFakturamottaker(false);
        }
      })
      .catch(() => {
        setFullmektigErFakturamottaker(false);
      });

    Api.Trygdeavgift.hentFakturamottaker(behandlingID).then((mottaker) => {
      setFakturamottaker(mottaker.navn);
    });
  };

  const oppdaterFritekster = useCallback(
    (innledningFritekst: string, trygdeavgiftFritekst: string) => {
      const erInnenforMaksLengde = [innledningFritekst, trygdeavgiftFritekst].every((tekst) =>
        vedtaksbrevFritekstSchema.isValidSync(tekst),
      );
      if (redigerbart && !vedtakPendingRef.current && erInnenforMaksLengde) {
        Api.Behandlinger.resultat
          .oppdaterFritekster(behandlingID, {
            innledningFritekst,
            trygdeavgiftFritekst,
          })
          .then(() => {
            setLagretInnledning(innledningFritekst);
            setLagretTrygdeavgift(trygdeavgiftFritekst);
          })
          .catch((error) => {
            /* eslint-disable-next-line no-console */
            console.error("Oppdatering av fritekster feilet: ", error);
          });
      }
    },
    [behandlingID, redigerbart],
  );

  const debouncedOppdaterFritekster = useMemo(() => Utils._debounce(oppdaterFritekster, 500), [oppdaterFritekster]);

  useEffect(() => {
    const nyTrygdeavgiftFritekst = formValues.trygdeavgiftFritekst ?? "";
    if (innledningFritekstTilBrev !== lagretInnledning || nyTrygdeavgiftFritekst !== lagretTrygdeavgift) {
      debouncedOppdaterFritekster(innledningFritekstTilBrev, nyTrygdeavgiftFritekst);
    } else {
      debouncedOppdaterFritekster.cancel();
    }
  }, [
    innledningFritekstTilBrev,
    formValues?.trygdeavgiftFritekst,
    lagretInnledning,
    lagretTrygdeavgift,
    debouncedOppdaterFritekster,
  ]);

  useEffect(() => () => debouncedOppdaterFritekster.cancel(), [debouncedOppdaterFritekster]);

  const hentTrygdeavgiftMottaker = () => {
    Api.Trygdeavgift.hentTrygdeavgiftMottaker(behandlingID).then((dto) => {
      setTrygdeavgiftMottaker(dto.trygdeavgiftMottaker);
    });
  };

  const hentPdfDokumenter = () => {
    Api.Fagsaker.aktoer.hent(saksnummer, MKV.Koder.aktoersroller.FULLMEKTIG).then((fullmektigListe) => {
      setPdfDokumenter([
        {
          dokumentData: {
            produserbardokument: MKV.Koder.brev.produserbaredokumenter.TRYGDEAVGIFT_INFORMASJONSBREV,
            mottaker:
              fullmektigListe?.length > 0 &&
              fullmektigListe?.find((fullmektig) =>
                fullmektig.fullmakter?.includes(MKV.Koder.fullmaktstype.FULLMEKTIG_TRYGDEAVGIFT),
              )
                ? MKV.Koder.mottakerroller.FULLMEKTIG
                : MKV.Koder.mottakerroller.BRUKER,
          },
        },
      ]);
    });
  };

  const oppdaterBetalingsvalg = () => {
    const valg =
      betalingsvalg === MKV.Koder.betalingstype.TREKK ? MKV.Koder.betalingstype.FAKTURA : MKV.Koder.betalingstype.TREKK;

    setBetalingsvalg(valg);

    Api.Fagsaker.fagsak.lagreBetalingsvalgForPensjonister(saksnummer, valg);
  };
  const betalingsvalgErFaktura = betalingsvalg === MKV.Koder.betalingstype.FAKTURA;
  const visFakturaMottaker = betalingsvalgErFaktura && fakturamottaker !== undefined;

  async function kontroller(data: any) {
    if (data.aktivtSteg && redigerbart && data.mottatteOpplysningerStatus === "OK") {
      setVedtakPending(true);
      const request = {
        behandlingID,
        vedtakstype,
        behandlingsresultattype: FASTSATT_TRYGDEAVGIFT,
        skalRegisteropplysningerOppdateres: oppdaterFørKontroll,
      };
      oppdaterFørKontroll = false;
      await kontrollerFerdigbehandling(request);
      setVedtakPending(false);
    }
  }

  const debouncedKontrollerBehandling = useCallback(Utils._debounce(kontroller, 500), [kontrollerFerdigbehandling]);

  useEffect(() => {
    debouncedKontrollerBehandling({ aktivtSteg, mottatteOpplysningerStatus, formValues });

    return () => {
      debouncedKontrollerBehandling.cancel();
      dispatch(kontrollOperations.resetKontrollFeil());
    };
  }, [aktivtSteg, redigerbart, mottatteOpplysningerStatus]);

  const onSubmit = async () => {
    debouncedOppdaterFritekster.cancel();
    vedtakPendingRef.current = true;
    setVedtakPending(true);
    const { FASTSATT_TRYGDEAVGIFT } = MKV.Koder.behandlinger.behandlingsresultattyper;

    try {
      // Brevet lages av det som er lagret. En autolagring kan være underveis, så vi lagrer alltid det som vises nå.
      await Api.Behandlinger.resultat.oppdaterFritekster(behandlingID, {
        innledningFritekst: innledningFritekstTilBrev,
        trygdeavgiftFritekst: formValues.trygdeavgiftFritekst ?? "",
      });

      await Api.Saksflyt.Trygdeavgift.iverksettPensjonist(behandlingID, {
        behandlingsresultatTypeKode: FASTSATT_TRYGDEAVGIFT,
        vedtakstype,
      });
      vedtakPendingRef.current = false;
      setVedtakPending(false);
      dispatch(tilForsiden());
    } catch (err) {
      if (err) {
        vedtakPendingRef.current = false;
        setVedtakPending(false);
      }
    }
  };

  return (
    <div className="vurderingBekreftelse">
      <Nav.Heading level="1" className="stegvelgertittel">
        Bekreft opplysninger
      </Nav.Heading>
      {!harHelseutgiftDekkesPeriodeFraTidligereÅr && (
        <Nav.BodyLong size="small">{trygdeavgiftMottaker?.term}</Nav.BodyLong>
      )}
      {mottakerErNav && (
        <Nav.HStack className="betalingsvalg">
          <Betalingsvalg
            skalSendeFaktura={betalingsvalgErFaktura}
            onBetalingsvalgChange={oppdaterBetalingsvalg}
            redigerbart={erRedigerbarBetalingsvalg}
          />
        </Nav.HStack>
      )}
      {visFakturaMottaker && (
        <Nav.HStack className="fakturamottaker">
          <Nav.BodyLong size="small" className="info">
            Faktura sendes til {fullmektigErFakturamottaker ? "fullmektig" : ""}: &nbsp;
          </Nav.BodyLong>

          <Nav.BodyLong size="small" className="bold">
            {fakturamottaker}
          </Nav.BodyLong>
        </Nav.HStack>
      )}
      {redigerbart && visFakturaMottaker && fullmektigErFakturamottaker ? (
        <FullmaktForTrygdeavgiftConfirmationPanel
          harBekreftet={harBekreftetFullmaktForTrygdeavgift}
          onChange={setHarBekreftetFullmaktForTrygdeavgift}
        />
      ) : null}
      <Nav.Row className="innledning_valg">
        <Nav.Column xs="6">
          <Forms.Select
            label="Innledning"
            name="innledningValg"
            control={control}
            readOnly={!redigerbart}
            emptyFieldDisabled
          >
            <option value={STANDARD_INNLEDNING} label="Standardtekst" />
            <option value={FRITEKST_INNLEDNING} label="Fritekst (erstatter standardtekst)" />
          </Forms.Select>
        </Nav.Column>
      </Nav.Row>
      {erFritekstInnledning && (
        <>
          <Forms.HtmlEditor
            name="innledningFritekst"
            control={control}
            className="fritekst_editor"
            disabled={!redigerbart}
            label="Fritekst til innledning"
          />
          <VedtaksbrevFritekstTeller verdi={formValues.innledningFritekst} />
        </>
      )}
      <Forms.HtmlEditor
        name="trygdeavgiftFritekst"
        control={control}
        className="fritekst_editor"
        disabled={!redigerbart}
        label="Fritekst for trygdeavgift"
      />
      <VedtaksbrevFritekstTeller verdi={formValues.trygdeavgiftFritekst} />
      <Dokumentliste
        behandlingID={behandlingID}
        dokumenter={pdfDokumenter.map((dok) => ({
          ...dok,
          dokumentData: {
            ...dok.dokumentData,
            innledningFritekst: innledningFritekstTilBrev,
            trygdeavgiftFritekst: formValues.trygdeavgiftFritekst,
          },
        }))}
      />
      <Mui.StegKnapper
        bekreftTekst="Bekreft og send orienteringsbrev til bruker"
        bekreftKnappProps={{
          disabled:
            !stegErGyldig ||
            !redigerbart ||
            !formIsValid ||
            (visFakturaMottaker && fullmektigErFakturamottaker && !harBekreftetFullmaktForTrygdeavgift),
          onClick: () => onSubmit(),
          loading: vedtakPending,
        }}
        tilbakeKnappProps={{ onClick: tilbake, disabled: !redigerbart }}
      />
    </div>
  );
}

export default VurderingBekreftelse;
