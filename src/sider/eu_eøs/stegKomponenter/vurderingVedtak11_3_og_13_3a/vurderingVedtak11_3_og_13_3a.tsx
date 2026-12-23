import * as Nav from "../../../../navFrontend";
import * as Mui from "../../../../felleskomponenter/ui";
import Dokumentliste, {
  BrevDokumentMetadataType,
  SedDokumentMetadataType,
} from "../../../../felleskomponenter/dokumentliste";
import MKV from "../../../../melosyskodeverk";
import * as KV from "../../../../kodeverk";
import { useSelector } from "react-redux";
import { useDispatch } from "../../../../hooks";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import * as Utils from "../../../../utils";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FieldValues, useForm } from "react-hook-form";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { yupResolver } from "@hookform/resolvers/yup";
import { vedtaksbrevFritekstSchema } from "../vedtaksbrevFritekstSchema";
import { VedtaksbrevFritekstTeller } from "../vedtaksbrevFritekstTeller";
import vurderingVedtak_11_3_og_13_3aSchema from "./vurderingVedtak11_3_og_13_3aSchema";
import { vedtakOperations } from "../../../../ducks/vedtak";
import { lovvalgsperioderOperations, lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { kontrollOperations } from "../../../../ducks/kontroll";
import { Datovelger } from "../../../../felleskomponenter/forms";
import LabelMedHjelpetekst from "../../../../felleskomponenter/labelMedHjelpetekst";
import {
  BEGRUNNELSE_FRITEKST_HJELPETEKST,
  INNLEDNING_FRITEKST_HJELPETEKST,
  NY_VURDERING_BAKGRUNN_HJELPETEKST,
  TRYGDEAVGIFT_FRITEKST_HJELPETEKST,
} from "../../../ikkeYrkesaktiv/stegKomponenter/vurderingVedtak/tekster";
import { KTObject } from "@navikt/melosys-kodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Api from "../../../../services/api";
import "../vurderingVedtak/vurderingVedtak.less";

interface VurderingVedtakProps {
  tilbake: () => void;
  aktivtSteg: boolean;
  redigerbart: boolean;
  pdfDokumenter: (BrevDokumentMetadataType | SedDokumentMetadataType)[];
  harFeilmeldinger: boolean;
  validerMottatteOpplysninger: () => Promise<void>;
  visPeriode?: boolean;
  visTrygdeavgiftFritekst?: boolean;
}

export function VurderingVedtak11_3_og_13_3a({
  redigerbart,
  aktivtSteg,
  tilbake,
  pdfDokumenter,
  harFeilmeldinger,
  validerMottatteOpplysninger,
  visPeriode = true,
  visTrygdeavgiftFritekst = false,
}: VurderingVedtakProps) {
  const endretLovvalgsperiode = (): boolean => {
    if (Utils._isEmpty(lovvalgsperiode)) return false;

    return (
      Utils.dato.datoDiffPure(soknadsperiode.fom, lovvalgsperiode.fomDato, "days") !== 0 ||
      Utils.dato.datoDiffPure(soknadsperiode.tom, lovvalgsperiode.tomDato, "days") !== 0
    );
  };

  const dispatch = useDispatch();
  const lovvalgsperiode = useSelector(lovvalgsperioderSelectors.LovvalgsperiodeSelector);
  const soknadsperiode = useSelector(mottatteOpplysningerSelectors.PeriodeSelector);
  const behandling = useSelector(behandlingerSelectors.BehandlingerSelector) as any;
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector) as number;
  const vedtakstype = useSelector(behandlingsresultatSelectors.VedtakstypeSelector);
  const lagretInnledningFritekst = useSelector(behandlingsresultatSelectors.InnledningFritekstSelector);
  const lagretBegrunnelseFritekst = useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector);
  const lagretTrygdeavgiftFritekst = useSelector(behandlingsresultatSelectors.TrygdeavgiftFritekstSelector);
  const [kontrollerPending, setKontrollerPending] = useState(false);
  const [vedtakPending, setVedtakPending] = useState(false);
  const vedtakPendingRef = useRef(false);

  const formattedFom = Utils.dato.formatterDatoTilNorsk(
    lovvalgsperiode !== null && !Utils._isEmpty(lovvalgsperiode) ? lovvalgsperiode.fomDato : soknadsperiode.fom,
  );
  const formattedTom = Utils.dato.formatterDatoTilNorsk(
    lovvalgsperiode !== null && !Utils._isEmpty(lovvalgsperiode) ? lovvalgsperiode.tomDato : soknadsperiode.tom,
  );

  const [initiellLovvalgsperiode] = useState({ formattedFom, formattedTom });

  const { watch, setValue, getValues, trigger, control, formState } = useForm({
    context: {
      soknadsperiode,
      visPeriode,
    },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(vurderingVedtak_11_3_og_13_3aSchema),
    mode: "onChange",
    defaultValues: {
      kopiTilArbeidsgiver: false,
      vedtakstypebegrunnelse: useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0],
      innledningFritekst: lagretInnledningFritekst || "",
      begrunnelseFritekst: lagretBegrunnelseFritekst || "",
      trygdeavgiftFritekst: lagretTrygdeavgiftFritekst || "",
      ...(visPeriode && {
        lovvalgsbestemmelse: lovvalgsperiode?.lovvalgsbestemmelse ?? "",
        fom: initiellLovvalgsperiode.formattedFom,
        tom: initiellLovvalgsperiode.formattedTom,
        korterePeriodeChecked: endretLovvalgsperiode(),
      }),
    } as FieldValues,
  });
  const formValues = watch();

  const oppdaterFritekster = useCallback(() => {
    const fritekster = {
      innledningFritekst: getValues("innledningFritekst"),
      begrunnelseFritekst: getValues("begrunnelseFritekst"),
      trygdeavgiftFritekst: getValues("trygdeavgiftFritekst"),
    };
    const erInnenforMaksLengde = Object.values(fritekster).every((tekst) =>
      vedtaksbrevFritekstSchema.isValidSync(tekst),
    );
    if (redigerbart && !vedtakPendingRef.current && erInnenforMaksLengde) {
      Api.Behandlinger.resultat.oppdaterFritekster(behandlingID, fritekster).catch((error) => {
        /* eslint-disable-next-line no-console */
        console.error("Oppdatering av fritekster feilet: ", error);
      });
    }
  }, [behandlingID, redigerbart, getValues]);

  const debouncedOppdaterFritekster = useMemo(() => Utils._debounce(oppdaterFritekster, 1000), [oppdaterFritekster]);

  // Alle stegene er montert samtidig, og editoren kan endre eldre tekst når den lastes. Det skal ikke lagres.
  const autolagreFritekster = () => {
    if (aktivtSteg) debouncedOppdaterFritekster();
  };

  useEffect(() => () => debouncedOppdaterFritekster.cancel(), [debouncedOppdaterFritekster]);

  const lagreLovvalgsperiode = async (lovvalgsperiodeData?: any) => {
    await dispatch(lovvalgsperioderOperations.opprettLovvalgsperiode(behandlingID, lovvalgsperiodeData));
  };

  const { lovvalgsbestemmelse, fom, tom } = formValues;
  const kontroller = async () => {
    await dispatch(
      kontrollOperations.kontrollerFerdigbehandling({
        behandlingID,
        vedtakstype: vedtakstype || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
        behandlingsresultattype: behandling.oppsummering.behandlingsresultattype.kode,
        skalRegisteropplysningerOppdateres: false,
      }),
    );
  };

  const stegErGyldig = redigerbart && formState.isValid && !harFeilmeldinger && !kontrollerPending;

  const mapDokumenter = (dokumenter: BrevDokumentMetadataType[]) => {
    return dokumenter.map((dokument: BrevDokumentMetadataType) => {
      dokument.dokumentData.innledningFritekst = formValues.innledningFritekst ?? "";
      dokument.dokumentData.begrunnelseFritekst = formValues.begrunnelseFritekst ?? "";
      dokument.dokumentData.trygdeavgiftFritekst = formValues.trygdeavgiftFritekst ?? "";
      dokument.dokumentData.nyVurderingBakgrunn = formValues.vedtakstypebegrunnelse;
      return dokument;
    });
  };

  const behandlingstemaUtenOrienteringsbrev = [
    MKV.Koder.behandlinger.behandlingstema.UTSENDT_ARBEIDSTAKER,
    MKV.Koder.behandlinger.behandlingstema.UTSENDT_SELVSTENDIG,
    MKV.Koder.behandlinger.behandlingstema.ARBEID_KUN_NORGE,
  ];

  const onSubmit = async () => {
    debouncedOppdaterFritekster.cancel();
    vedtakPendingRef.current = true;
    setVedtakPending(true);

    validerMottatteOpplysninger()
      .then(() => {
        dispatch(vedtakOperations.fatt(behandlingID, lagFattVedtakEOSReqDto())).then((res: any) => {
          if (res.data?.data?.error) {
            vedtakPendingRef.current = false;
            setVedtakPending(false);
          }
        });
      })
      .catch(() => {
        vedtakPendingRef.current = false;
        setVedtakPending(false);
      });
  };

  const lagFattVedtakEOSReqDto = () => {
    return {
      behandlingsresultatTypeKode: MKV.Koder.behandlinger.behandlingsresultattyper.FASTSATT_LOVVALGSLAND,
      kopiTilArbeidsgiver: formValues.kopiTilArbeidsgiver,
      vedtakstype: vedtakstype || MKV.Koder.vedtakstyper.FØRSTEGANGSVEDTAK,
      innledningFritekst: formValues.innledningFritekst || null,
      begrunnelseFritekst: formValues.begrunnelseFritekst || null,
      trygdeavgiftFritekst: formValues.trygdeavgiftFritekst || null,
      nyVurderingBakgrunn: formValues.vedtakstypebegrunnelse,
    };
  };

  const leggTilEllerFjernOrienteringsbrev = (kopiTilArbeidsgiverChecked: boolean) => {
    const harOrienteringsbrev = pdfDokumenter.some(
      (dokument: any) =>
        dokument.dokumentData.produserbardokument ===
        MKV.Koder.brev.produserbaredokumenter.ORIENTERING_TIL_ARBEIDSGIVER_OM_VEDTAK,
    );

    if (!harOrienteringsbrev && kopiTilArbeidsgiverChecked) {
      pdfDokumenter.push({
        dokumentData: {
          produserbardokument: MKV.Koder.brev.produserbaredokumenter.ORIENTERING_TIL_ARBEIDSGIVER_OM_VEDTAK,
          erInnvilgelse: true,
          mottaker: MKV.Koder.mottakerroller.ARBEIDSGIVER,
        },
      });
    } else {
      const index = pdfDokumenter.findIndex(
        (dokument: any) =>
          dokument.dokumentData.produserbardokument ===
          MKV.Koder.brev.produserbaredokumenter.ORIENTERING_TIL_ARBEIDSGIVER_OM_VEDTAK,
      );

      if (index > -1) {
        pdfDokumenter.splice(index, 1);
      }
    }
  };

  const erNyVurdering =
    behandling.oppsummering.behandlingstype.kode === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;

  const lagreOgKontroller = async () => {
    setKontrollerPending(true);
    // Uten periode er lovvalgsperioden allerede lagret i periodesteget.
    if (visPeriode) {
      await lagreLovvalgsperiode({
        fomDato: Utils.dato.formatterDatoTilISO(fom),
        tomDato: Utils.dato.formatterDatoTilISO(tom, ""),
        lovvalgsbestemmelse,
      });
    }
    await kontroller();
    setKontrollerPending(false);
  };

  useEffect(() => {
    if (!formState.isValid) return;
    // isValid gjelder fortsatt de forrige verdiene når en dato nettopp er endret.
    trigger(["lovvalgsbestemmelse", "fom", "tom"]).then((erGyldig) => {
      if (erGyldig) lagreOgKontroller();
    });
  }, [formState.isValid, lovvalgsbestemmelse, fom, tom]);

  return (
    <div className="vedtak">
      <Nav.Heading level="1" className="stegvelgertittel">
        Omfattet av norsk trygdelovgivning
      </Nav.Heading>
      {visPeriode && (
        <>
          <Mui.KodeTermSelect
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
              setValue("lovvalgsbestemmelse", e.target.value, { shouldValidate: true });
            }}
            label="Velg en lovvalgsbestemmelse"
            value={formValues.lovvalgsbestemmelse}
            koder={[
              KV.kodeTilObjekt(
                MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A,
                MKV.KTObjects.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004,
              ),
              KV.kodeTilObjekt(
                MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia
                  .KONV_EFTA_STORBRITANNIA_ART13_3A,
                MKV.KTObjects.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia,
              ),
            ]}
            redigerbart={redigerbart}
            disableForsteValg
            className="ktselect__slim"
            feil={null}
          />

          <Nav.BodyLong weight="semibold" size="small" className="undertittel">
            Lovvalgsperiode
          </Nav.BodyLong>
          <Nav.Column>
            {formValues.fom} - {formValues.tom}
          </Nav.Column>

          <Nav.Checkbox
            key="korterePeriode"
            value={formValues.korterePeriodeChecked}
            checked={formValues.korterePeriodeChecked}
            onChange={(a) => {
              setValue("korterePeriodeChecked", a.target.checked);
            }}
            readOnly={!redigerbart}
          >
            Lovvalget innvilges for en kortere periode
          </Nav.Checkbox>

          {formValues.korterePeriodeChecked && soknadsperiode.fom && (
            <Nav.Row className="skjema__panel__rad">
              <Nav.Column xs="3" className="dato">
                <Datovelger
                  readOnly={!redigerbart}
                  name="fom"
                  minDate={Utils.dato.norskStringTilDate(initiellLovvalgsperiode.formattedFom)}
                  maxDate={Utils.dato.norskStringTilDate(tom)}
                  label="Startdato"
                  control={control}
                />
              </Nav.Column>
              <Nav.Column xs="3" className="dato">
                <Datovelger
                  readOnly={!redigerbart}
                  name="tom"
                  minDate={Utils.dato.norskStringTilDate(fom)}
                  maxDate={Utils.dato.norskStringTilDate(initiellLovvalgsperiode.formattedTom)}
                  label="Sluttdato"
                  control={control}
                />
              </Nav.Column>
            </Nav.Row>
          )}
        </>
      )}

      {erNyVurdering && (
        <Nav.Row className="2">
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
              emptyFieldDisabled={!!formValues?.vedtakstypebegrunnelse}
              control={control}
            >
              {MKV.KTObjects.begrunnelser.nyvurderingbakgrunner?.map((bakgrunn: KTObject) => (
                <option key={bakgrunn.kode} value={bakgrunn.kode} label={bakgrunn.term || ""} />
              ))}
            </Forms.Select>
          </Nav.Column>
        </Nav.Row>
      )}

      <Nav.Row className="fritekst">
        <Nav.Column xs="7">
          <Nav.BodyLong as="div" weight="semibold" size="small" className="fritekst_overskrift">
            <LabelMedHjelpetekst label="Fritekst til innledning" hjelpetekst={INNLEDNING_FRITEKST_HJELPETEKST} />
          </Nav.BodyLong>
          <Forms.HtmlEditor
            name="innledningFritekst"
            control={control}
            className="fritekst_editor"
            disabled={!redigerbart}
            onChange={autolagreFritekster}
          />
          <VedtaksbrevFritekstTeller verdi={formValues.innledningFritekst} />
        </Nav.Column>
      </Nav.Row>

      <Nav.Row className="fritekst">
        <Nav.Column xs="7">
          <Nav.BodyLong as="div" weight="semibold" size="small" className="fritekst_overskrift">
            <LabelMedHjelpetekst label="Fritekst til begrunnelse" hjelpetekst={BEGRUNNELSE_FRITEKST_HJELPETEKST} />
          </Nav.BodyLong>
          <Forms.HtmlEditor
            name="begrunnelseFritekst"
            control={control}
            className="fritekst_editor"
            disabled={!redigerbart}
            onChange={autolagreFritekster}
          />
          <VedtaksbrevFritekstTeller verdi={formValues.begrunnelseFritekst} />
        </Nav.Column>
      </Nav.Row>

      {visTrygdeavgiftFritekst && (
        <Nav.Row className="fritekst">
          <Nav.Column xs="7">
            <Nav.BodyLong as="div" weight="semibold" size="small" className="fritekst_overskrift">
              <LabelMedHjelpetekst
                label="Fritekst til avsnitt om trygdeavgift"
                hjelpetekst={TRYGDEAVGIFT_FRITEKST_HJELPETEKST}
              />
            </Nav.BodyLong>
            <Forms.HtmlEditor
              name="trygdeavgiftFritekst"
              control={control}
              className="fritekst_editor"
              disabled={!redigerbart}
              onChange={autolagreFritekster}
            />
            <VedtaksbrevFritekstTeller verdi={formValues.trygdeavgiftFritekst} />
          </Nav.Column>
        </Nav.Row>
      )}
      {stegErGyldig && !behandlingstemaUtenOrienteringsbrev.includes(behandling.oppsummering.behandlingstema?.kode) && (
        <Nav.Checkbox
          key="kopiTilArbeidsgiver"
          value={formValues.kopiTilArbeidsgiver}
          onChange={(a) => {
            setValue("kopiTilArbeidsgiver", a.target.checked);
            leggTilEllerFjernOrienteringsbrev(a.target.checked);
          }}
          readOnly={!redigerbart}
        >
          Send kopi til arbeidsgiver/virksomhet
        </Nav.Checkbox>
      )}
      <Nav.Row>
        <Nav.Column xs="7">
          {stegErGyldig && (
            <Dokumentliste
              behandlingID={behandlingID}
              dokumenter={mapDokumenter(pdfDokumenter as BrevDokumentMetadataType[])}
            />
          )}
        </Nav.Column>
      </Nav.Row>

      <Mui.StegKnapper
        bekreftKnappProps={{
          onClick: onSubmit,
          disabled: !stegErGyldig,
          loading: vedtakPending,
        }}
        bekreftTekst="Fatt vedtak"
        tilbakeKnappProps={{ onClick: tilbake, disabled: !redigerbart }}
      />
    </div>
  );
}
