import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import * as Forms from "../../../../felleskomponenter/forms";
import * as Nav from "../../../../navFrontend";
import * as Ikoner from "../../../../resources/images";
import * as Api from "../../../../services/api";
import * as Utils from "../../../../utils";
import { useDispatch } from "../../../../hooks";

import bem from "../../../../bemUtils";
import LabelMedHjelpetekst from "../../../../felleskomponenter/labelMedHjelpetekst";
import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { lovvalgsperioderOperations } from "../../../../ducks/lovvalgsperioder";

import { PERIODE_HJELPETEKST } from "../vurderingVedtak/tekster";
import periodeSchema from "./periodeSchema";
import "./periode.less";

const periodeCls = bem("trygdeavtalePeriode");

interface FormValues {
  lovvalgsperiodeFom?: string | null;
  lovvalgsperiodeTom?: string | null;
}

interface Props {
  resultat: Api.Trygdeavtale.Resultat;
  redigerbart: boolean;
  oppdaterFlyt: (resultat: Api.Trygdeavtale.Resultat, callback?: () => void) => void;
  // Steget bruker gyldigheten til knappen sin, som da også er av mens en ugyldig dato står i feltet.
  onGyldigEndret: (gyldig: boolean) => void;
}

// Lovvalgsperioden fra flyten, med endring av tom. Vises i bestemmelsessteget når togglen er på.
export function Periode({ resultat, redigerbart, oppdaterFlyt, onGyldigEndret }: Props) {
  const dispatch = useDispatch();
  const behandlingID = useSelector(behandlingerSelectors.BehandlingIDSelector);

  // Perioden kan endres i andre steg. Felt brukeren har endret, beholdes.
  const values = useMemo(
    () => ({
      lovvalgsperiodeFom: resultat.lovvalgsperiodeFom && Utils.dato.formatterDatoTilNorsk(resultat.lovvalgsperiodeFom),
      lovvalgsperiodeTom: resultat.lovvalgsperiodeTom && Utils.dato.formatterDatoTilNorsk(resultat.lovvalgsperiodeTom),
    }),
    [resultat.lovvalgsperiodeFom, resultat.lovvalgsperiodeTom],
  );
  const {
    control,
    formState: { isValid, errors },
  } = useForm({
    resolver: yupResolver<FieldValues, unknown, FieldValues>(periodeSchema),
    mode: "onChange",
    values,
    resetOptions: { keepDirtyValues: true },
  });
  const formValues = useWatch({ control }) as FormValues;
  const periodeIsValid = !errors.lovvalgsperiodeFom && !errors.lovvalgsperiodeTom;

  const [visTomEndringFelt, setVisTomEndringFelt] = useState(false);

  useEffect(() => {
    onGyldigEndret(isValid);
  }, [isValid]);

  const handleLagreTomEndring = () => {
    if (redigerbart && formValues) {
      oppdaterFlyt(
        {
          ...resultat,
          lovvalgsperiodeFom: Utils.dato.formatterDatoTilISO(formValues.lovvalgsperiodeFom, null),
          lovvalgsperiodeTom: Utils.dato.formatterDatoTilISO(formValues.lovvalgsperiodeTom, null),
        },
        () => dispatch(lovvalgsperioderOperations.hent(behandlingID)),
      );
      setVisTomEndringFelt(false);
    }
  };

  return (
    <>
      <Nav.BodyLong as="div" weight="semibold" size="small" className={periodeCls.element("info")}>
        <LabelMedHjelpetekst label="Lovvalgsperiode" hjelpetekst={PERIODE_HJELPETEKST} />
      </Nav.BodyLong>
      <Nav.BodyLong size="small" className={periodeCls.element("datofelt_wrapper")}>
        <span className={periodeCls.element("datofelt_fom")}>
          {`${formValues?.lovvalgsperiodeFom ? formValues?.lovvalgsperiodeFom : ""} -`}&nbsp;
        </span>
        {visTomEndringFelt ? (
          <span className={periodeCls.element("datofelt")}>
            <Forms.Datovelger label="" name="lovvalgsperiodeTom" control={control} readOnly={!redigerbart} />
            <Nav.Button variant="primary" disabled={!redigerbart || !periodeIsValid} onClick={handleLagreTomEndring}>
              Lagre
            </Nav.Button>
          </span>
        ) : (
          <span>{Utils.dato.formatterDatoTilNorsk(formValues?.lovvalgsperiodeTom)}</span>
        )}
        {!visTomEndringFelt && (
          <Nav.Button
            icon={<Ikoner.BlyantActive />}
            variant="tertiary"
            onClick={() => setVisTomEndringFelt(true)}
            disabled={!redigerbart}
          >
            Endre
          </Nav.Button>
        )}
      </Nav.BodyLong>
    </>
  );
}
