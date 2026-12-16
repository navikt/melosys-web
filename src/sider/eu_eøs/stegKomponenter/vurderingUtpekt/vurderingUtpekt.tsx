import { MouseEvent, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Controller, FieldValues, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { KTObject } from "@navikt/melosys-kodeverk";
import { RootState } from "AppTypes";
import { useDispatch } from "../../../../hooks";

import * as Api from "../../../../services/api";
import * as Nav from "../../../../navFrontend";
import * as KV from "../../../../kodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Utils from "../../../../utils";
import SingleSelect from "../../../../felleskomponenter/forms/singleSelect";

import MKV, { MKVUtils } from "../../../../melosyskodeverk";
import RegisterKontrollTreff from "../../../../felleskomponenter/registerkontrollTreff";

import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import { flytSelectors } from "../../../../ducks/flyt";
import { lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { vurderUtpekingActions, vurderUtpekingTypes } from "../../../../ducks/vurderUtpeking";

import {
  konverterLovvalgsbestemmelseTilStegData,
  konverterLovvalgslandTilStegData,
  konverterLovvalgsperiodeTilStegData,
  lagLovvalgsbestemmelse,
  lagLovvalgsland,
  lagLovvalgsperiode,
  slettLovvalgsperiode,
} from "../../../../felleskomponenter/stegvelger";
import vurderingUtpektSchema from "./vurderingUtpektSchema";

import "./vurderingUtpekt.less";

const INGEN_BEGRUNNELSER: string[] = [];

const lovvalgsbestemmelserStottetAvBrevVedNorgeUtpekt = MKV.Kodekombinasjoner.alleEØSLovvalg.filter(
  ({ kode }) =>
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1A ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1B1 ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1B2 ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1B3 ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_1B4 ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_2A ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_2B ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_3 ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART13_4 ||
    kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3A,
);

interface VurderingUtpektProps {
  slettData: (data?: unknown) => void;
  tilbake: () => void;
  bekreftOgFortsett: () => void;
  oppdaterData: (data: unknown) => void;
  redigerbart: boolean;
  tilstand: {
    harAvklaring: boolean;
    lovvalgsbestemmelse?: string;
    lovvalgsland?: string;
  };
}

const formatterDato = (dato?: string) => (dato ? Utils.dato.formatterDatoTilNorsk(dato) : "");

function VurderingUtpekt({
  slettData,
  tilbake,
  bekreftOgFortsett,
  oppdaterData,
  redigerbart,
  tilstand: { harAvklaring, lovvalgsbestemmelse, lovvalgsland },
}: VurderingUtpektProps) {
  const dispatch = useDispatch();

  const behandlingsstatus = useSelector(behandlingerSelectors.BehandlingsstatusKodeSelector);
  const erAvsluttetEllerMidlertidigBeslutning = MKVUtils.erAvsluttetEllerMidlertidigBeslutning(behandlingsstatus);
  const lovvalgsperiodeFom = useSelector(lovvalgsperioderSelectors.FomDatoSelector);
  const lovvalgsperiodeTom = useSelector(lovvalgsperioderSelectors.TomDatoSelector);
  const soknadsperiodeFom = useSelector(mottatteOpplysningerSelectors.PeriodeFomSelector);
  const soknadsperiodeTom = useSelector(mottatteOpplysningerSelectors.PeriodeTomSelector);
  const behandlingLovvalgsperiodeFom = useSelector(behandlingerSelectors.LovvalgsperiodeFomSelector);
  const behandlingLovvalgsperiodeTom = useSelector(behandlingerSelectors.LovvalgsperiodeTomSelector);
  const utpekingVurdering = useSelector(flytSelectors.UtpekingVurderingSelector);
  const overgangsregelbestemmelser = useSelector(
    mottatteOpplysningerSelectors.OvergangsregelbestemmelserSelector,
  ) as KTObject[];
  const vurderingBegrunnelser =
    (useSelector(behandlingsresultatSelectors.KontrollresultatBegrunnelseKoderSelector) as string[] | undefined) ??
    INGEN_BEGRUNNELSER;
  const ytterligereInformasjon = useSelector(mottatteOpplysningerSelectors.YtterligereInformasjonSelector) as
    string | null;
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector) as string;
  const behandlingID = useSelector((state: RootState) => behandlingerSelectors.BehandlingIDSelector(state)) as number;

  const lovvalgsperiode = erAvsluttetEllerMidlertidigBeslutning
    ? { fomDato: lovvalgsperiodeFom, tomDato: lovvalgsperiodeTom }
    : { fomDato: soknadsperiodeFom, tomDato: soknadsperiodeTom };

  const { control, handleSubmit, setValue, trigger, formState } = useForm({
    resolver: yupResolver<FieldValues, unknown, FieldValues>(vurderingUtpektSchema),
    mode: "onChange",
    defaultValues: {
      fom: formatterDato(erAvsluttetEllerMidlertidigBeslutning ? lovvalgsperiodeFom : behandlingLovvalgsperiodeFom),
      tom: formatterDato(erAvsluttetEllerMidlertidigBeslutning ? lovvalgsperiodeTom : behandlingLovvalgsperiodeTom),
      lovvalgsbestemmelse: lovvalgsbestemmelse || "",
      lovvalgsland,
      utpekingVurdering,
      overgangsregelbestemmelser: overgangsregelbestemmelser.map((o) => o.kode),
    },
  });
  const formValues = useWatch({ control }) as vurderUtpekingTypes.Verdier;

  const [erBucAapen, setErBucAapen] = useState(true);

  useEffect(() => {
    dispatch(vurderUtpekingActions.oppdaterVerdier(formValues));
  }, [formValues]);

  useEffect(() => {
    dispatch(vurderUtpekingActions.oppdaterGyldig(formState.isValid));
  }, [formState.isValid]);

  useEffect(() => {
    Api.Kontroll.erBucAapen(behandlingID).then((res) => {
      setErBucAapen(res);
      if (!res)
        setValue("utpekingVurdering", MKV.Koder.utfallregistreringunntak.GODKJENT, {
          shouldValidate: true,
        });
    });
    if (lovvalgsland) {
      oppdaterData(konverterLovvalgslandTilStegData(lovvalgsland));
      oppdaterData(lagLovvalgsland(lovvalgsland));
    }
    if (lovvalgsbestemmelse) oppdaterData(konverterLovvalgsbestemmelseTilStegData(lovvalgsbestemmelse));
    oppdaterData(konverterLovvalgsperiodeTilStegData(lovvalgsperiode));

    return () => {
      slettData();
      dispatch(vurderUtpekingActions.nullstill());
    };
  }, []);

  useEffect(() => {
    oppdaterData(lagLovvalgsbestemmelse(formValues.lovvalgsbestemmelse));
    trigger("overgangsregelbestemmelser");
  }, [formValues.lovvalgsbestemmelse]);

  useEffect(() => {
    const { fom, tom } = formValues;
    if (Utils.dato.vaskInputDato(fom) && Utils.dato.vaskInputDato(tom)) {
      oppdaterData(
        lagLovvalgsperiode({
          fomDato: Utils.dato.formatterDatoTilISO(fom),
          tomDato: Utils.dato.formatterDatoTilISO(tom),
        }),
      );
    } else {
      slettData(slettLovvalgsperiode());
    }
  }, [formValues]);

  const visLovvalgsland = formValues.lovvalgsland && formValues.lovvalgsland !== MKV.Koder.landkoder.NO;
  const lovvalgslandTerm = KV.kodeTilTerm(formValues.lovvalgsland, MKV.KTObjects.landkoder);
  const lovvalgsbestemmelser =
    behandlingstema === MKV.Koder.behandlinger.behandlingstema.BESLUTNING_LOVVALG_NORGE
      ? lovvalgsbestemmelserStottetAvBrevVedNorgeUtpekt
      : MKV.Kodekombinasjoner.alleEØSLovvalg;

  return (
    <form className="vurderingutpekt" onSubmit={handleSubmit(() => bekreftOgFortsett())}>
      {!erBucAapen ? (
        <Nav.Alert className="buc__varsel" variant="warning">
          <strong>BUC er lukket</strong>
          <ul>
            <li>Du kan godkjenne perioden ved å trykke &quot;Bekreft og fortsett&quot;.</li>
            <li>
              Hvis du ikke ønsker å godkjenne perioden må du sende en SED i en ny BUC og oppdatere behandlingsstatus til
              &quot;Avventer svar fra utenlandsk trygdemyndighet&quot;.
            </li>
          </ul>
        </Nav.Alert>
      ) : null}
      <Nav.Heading level="1" className="stegvelgertittel">
        Vurder lovvalgsbeslutningen (A003)
      </Nav.Heading>
      <Nav.Row className="rad">
        <Nav.Column xs="7">
          {vurderingBegrunnelser.length > 0 && (
            <>
              <Nav.BodyLong weight="semibold" size="small">
                Treff ved automatisk kontroll
              </Nav.BodyLong>
              <RegisterKontrollTreff vurderingBegrunnelser={vurderingBegrunnelser} />
            </>
          )}
        </Nav.Column>
      </Nav.Row>
      {visLovvalgsland && (
        <Nav.Row className="rad">
          <Nav.Column xs="5">
            <Nav.BodyLong weight="semibold" size="small">
              Lovvalgsland
            </Nav.BodyLong>
            <Nav.BodyLong size="small">{lovvalgslandTerm}</Nav.BodyLong>
          </Nav.Column>
        </Nav.Row>
      )}
      <Nav.Row className="rad">
        <Nav.Column xs="5">
          <SingleSelect
            name="lovvalgsbestemmelse"
            control={control}
            label="Grunnlag"
            disabled={!redigerbart}
            options={lovvalgsbestemmelser.map(({ kode, term }) => ({ value: kode, label: term ?? kode }))}
          />
        </Nav.Column>
      </Nav.Row>
      {(redigerbart || formValues.overgangsregelbestemmelser) && (
        <Nav.Row className="rad">
          <Nav.Column xs="5">
            <Controller
              name="overgangsregelbestemmelser"
              control={control}
              render={({ field, fieldState }) => (
                <Mui.KodeTermCheckboxGroup
                  legend="Overgangsregler gjelder"
                  muligeValg={MKV.KTObjects.lovvalgsbestemmelser.overgangsregelbestemmelser}
                  defaultValg={field.value}
                  onChange={field.onChange}
                  disabled={!redigerbart}
                  error={fieldState.error?.message}
                />
              )}
            />
          </Nav.Column>
        </Nav.Row>
      )}
      <Nav.Row className="rad">
        <Nav.Column xs="5">
          <Nav.BodyLong weight="semibold" size="small">
            Lovvalgsperiode
          </Nav.BodyLong>
          <Nav.Row>
            <Nav.Column xs="6">
              <Forms.Datovelger
                label="Fra og med"
                name="fom"
                control={control}
                readOnly={!redigerbart}
                onChange={() => trigger("tom")}
              />
            </Nav.Column>
            <Nav.Column xs="6">
              <Forms.Datovelger
                label="Til og med"
                name="tom"
                control={control}
                readOnly={!redigerbart}
                minDate={Utils.dato.norskStringTilDate(formValues.fom)}
              />
            </Nav.Column>
          </Nav.Row>
        </Nav.Column>
      </Nav.Row>
      <Nav.Row className="rad">
        {ytterligereInformasjon && (
          <Nav.Column xs="12">
            <Nav.BodyLong weight="semibold" size="small">
              Ytterligere informasjon fra SED
            </Nav.BodyLong>
            <Nav.BodyLong size="small">{ytterligereInformasjon}</Nav.BodyLong>
          </Nav.Column>
        )}
      </Nav.Row>
      <Nav.Row>
        <Nav.Column xs="5">
          <Forms.RadioGroup
            key={String(erBucAapen)}
            legend="Skal lovvalget godkjennes?"
            name="utpekingVurdering"
            control={control}
            readOnly={!redigerbart || !erBucAapen}
          >
            <Nav.Radio value={MKV.Koder.utfallregistreringunntak.GODKJENT}>Godkjenn</Nav.Radio>
            <Nav.Radio value={MKV.Koder.utfallregistreringunntak.IKKE_GODKJENT}>Ikke godkjenn</Nav.Radio>
          </Forms.RadioGroup>
        </Nav.Column>
      </Nav.Row>
      <Mui.StegKnapper
        bekreftKnappProps={{
          disabled: !(redigerbart && harAvklaring),
        }}
        tilbakeKnappProps={{
          onClick: (e: MouseEvent) => {
            e.preventDefault();
            tilbake();
          },
          disabled: !redigerbart,
        }}
      />
    </form>
  );
}

export default VurderingUtpekt;
