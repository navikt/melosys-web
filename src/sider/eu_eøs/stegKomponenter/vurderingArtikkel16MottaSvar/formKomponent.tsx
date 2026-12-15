import MKV from "../../../../melosyskodeverk";
import * as Utils from "../../../../utils";
import { lagAnmodningsperiodesvar } from "../../../../felleskomponenter/stegvelger";
import { useCallback, useEffect } from "react";
import { FieldValues, Resolver, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Nav from "../../../../navFrontend";
import * as Forms from "../../../../felleskomponenter/forms";
import vurderingArtikkel16MottaSvarSchema from "./vurderingArtikkel16MottaSvarSchema";
import {
  anmodningsperiodesvarOperations,
  anmodningsperiodesvarSelectors,
} from "../../../../ducks/anmodningsperiodesvar";
import { useSelector } from "react-redux";
import { useDispatch } from "../../../../hooks";
import { anmodningsperioderSelectors } from "../../../../ducks/anmodningsperioder";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { lovvalgsperioderOperations } from "../../../../ducks/lovvalgsperioder";
import { AnmodningsperiodesvarResDto } from "../../../../services/modules/anmodningsperioder/svar/svar";

const { INNVILGELSE, DELVIS_INNVILGELSE, AVSLAG } = MKV.Koder.anmodningsperiodesvartyper;

interface FormValuesProps {
  anmodningsperiodeSvarType: string;
  endretPeriode: {
    fom: string;
    tom: string;
  };
  begrunnelseFritekst: string;
}

type FormKomponentProps = {
  redigerbart: boolean;
  oppdaterData: (data: any) => void;
  soknadsperiode: {
    fom?: string;
    tom?: string;
  };
  settFormIsValid: (formIsValid: boolean) => void;
};

const schemaResolver = yupResolver<FieldValues, unknown, FieldValues>(vurderingArtikkel16MottaSvarSchema);

// Svartypen må leses fra verdiene som valideres, ikke fra forrige render
const resolver: Resolver<FieldValues> = (values, context, options) =>
  schemaResolver(
    values,
    { ...(context as object), anmodningsperiodeSvarType: values.anmodningsperiodeSvarType },
    options,
  );

function FormKomponent({ redigerbart, oppdaterData, soknadsperiode, settFormIsValid }: FormKomponentProps) {
  const dispatch = useDispatch();
  const anmodningsperiodeID = useSelector(anmodningsperioderSelectors.AnmodningsperiodeIDSelector);
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);
  const lagretSvar = useSelector(anmodningsperiodesvarSelectors.AnmodningsperiodesvarSelector);

  const {
    control,
    watch,
    trigger,
    formState: { isValid: formIsValid },
  } = useForm({
    resolver,
    context: { soknadsperiode },
    mode: "onChange",
    defaultValues: {
      anmodningsperiodeSvarType: lagretSvar.anmodningsperiodeSvarType,
      endretPeriode: {
        fom: Utils.dato.formatterDatoTilNorsk(lagretSvar.endretPeriode?.fom),
        tom: Utils.dato.formatterDatoTilNorsk(lagretSvar.endretPeriode?.tom),
      },
      begrunnelseFritekst: lagretSvar.begrunnelseFritekst || "",
    },
  });
  const formValues = watch() as FormValuesProps;

  useEffect(() => {
    settFormIsValid(formIsValid);
  }, [formIsValid]);

  const lagreSvar = async (data: FormValuesProps & { formIsValid: boolean }) => {
    if (data.anmodningsperiodeSvarType && data.formIsValid) {
      const sendEndretPeriode = data.anmodningsperiodeSvarType === DELVIS_INNVILGELSE;
      const svar: AnmodningsperiodesvarResDto = {
        anmodningsperiodeSvarType: data.anmodningsperiodeSvarType,
        endretPeriode: {
          fom:
            sendEndretPeriode && data.endretPeriode.fom ? Utils.dato.formatterDatoTilISO(data.endretPeriode.fom) : null,
          tom:
            sendEndretPeriode && data.endretPeriode.tom ? Utils.dato.formatterDatoTilISO(data.endretPeriode.tom) : null,
        },
        begrunnelseFritekst: data.begrunnelseFritekst || null,
      };

      await dispatch(anmodningsperiodesvarOperations.send(anmodningsperiodeID, svar));
      // Backend lager lovvalgsperioden fra svaret. Trygdeavgiftssteget trenger den før vedtakssteget henter den.
      await dispatch(lovvalgsperioderOperations.hent(behandlingID));
      oppdaterData(lagAnmodningsperiodesvar(svar));
    }
  };
  const debouncedLagreSvar = useCallback(Utils._debounce(lagreSvar, 1000), [oppdaterData, lagAnmodningsperiodesvar]);

  // watch() gir nytt objekt ved hver render, og lagring oppdaterer redux. Sammenlign på innhold for å unngå lagreløkke.
  const formValuesJson = JSON.stringify(formValues);
  useEffect(() => {
    if (redigerbart) {
      debouncedLagreSvar({ ...formValues, formIsValid });
    }
    return () => debouncedLagreSvar.cancel();
  }, [formValuesJson, formIsValid]);

  const visLovvalgsperiode = formValues.anmodningsperiodeSvarType === DELVIS_INNVILGELSE;
  const visFritekstFelt = [DELVIS_INNVILGELSE, AVSLAG].includes(formValues.anmodningsperiodeSvarType);

  return (
    <form name="anmodningSvar" id="anmodningSvar" onSubmit={(e) => e.preventDefault()}>
      <Nav.Row className="svarFraMyndighetRow">
        <Nav.Column xs="6">
          <Forms.RadioGroup
            legend="Svar fra myndighetene"
            name="anmodningsperiodeSvarType"
            control={control}
            readOnly={!redigerbart}
          >
            <Nav.Radio value={INNVILGELSE}>Innvilgelse</Nav.Radio>
            <Nav.Radio value={DELVIS_INNVILGELSE}>Delvis innvilgelse</Nav.Radio>
            <Nav.Radio value={AVSLAG}>Avslag</Nav.Radio>
          </Forms.RadioGroup>
        </Nav.Column>
      </Nav.Row>
      {visLovvalgsperiode && (
        <Nav.Row>
          <Nav.Column xs="6">
            <Nav.Row>
              <Nav.Column xs="6">
                <Forms.Datovelger
                  label="Startdato"
                  name="endretPeriode.fom"
                  control={control}
                  readOnly={!redigerbart}
                  onChange={() => trigger("endretPeriode.tom")}
                />
              </Nav.Column>
              <Nav.Column xs="6">
                <Forms.Datovelger
                  label="Sluttdato"
                  name="endretPeriode.tom"
                  control={control}
                  readOnly={!redigerbart}
                />
              </Nav.Column>
            </Nav.Row>
          </Nav.Column>
        </Nav.Row>
      )}
      {visFritekstFelt && (
        <Nav.Row>
          <Nav.Column xs="12">
            <Forms.Textarea
              name="begrunnelseFritekst"
              control={control}
              readOnly={!redigerbart}
              label="Begrunnelse"
              maxLength={4000}
            />
          </Nav.Column>
        </Nav.Row>
      )}
    </form>
  );
}

export default FormKomponent;
