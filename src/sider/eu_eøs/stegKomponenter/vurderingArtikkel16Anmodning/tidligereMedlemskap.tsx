import { useSelector } from "react-redux";
import { formatterDatoTilNorsk } from "../../../../utils/dato";
import * as Nav from "../../../../navFrontend";
import { Medlemsperiode } from "../../../../services/modules/behandlinger/behandling";
import { useDispatch } from "../../../../hooks";
import { behandlingsperioderOperations, behandlingsperioderSelectors } from "../../../../ducks/behandlingsperioder";

interface TidligereMedlemskapProps {
  redigerbart: boolean;
  medlemskap: {
    perioderMed?: Medlemsperiode[];
    perioderUten?: Medlemsperiode[];
    perioderUavklart?: Medlemsperiode[];
  };
  land: string;
}

function TidligereMedlemskap({ medlemskap, redigerbart, land }: TidligereMedlemskapProps) {
  const dispatch = useDispatch();
  const valgtePeriodeIDer = useSelector(behandlingsperioderSelectors.tidligereMedlemskap) as number[];

  const oppdaterOgLagre = async (tidligeremedlemskap: number[]) => {
    await dispatch(behandlingsperioderOperations.oppdaterPerioderState({ tidligeremedlemskap }));
    await dispatch(behandlingsperioderOperations.lagre());
  };

  if (!medlemskap?.perioderMed) return null;
  return (
    <Nav.CheckboxGroup
      legend={`Velg direkte forutgående perioder i ${land}`}
      readOnly={!redigerbart}
      value={valgtePeriodeIDer}
      onChange={oppdaterOgLagre}
      size="small"
    >
      {medlemskap.perioderMed.map(({ periodeID, periode }) => (
        <Nav.Checkbox key={periodeID} value={periodeID}>
          {`Periode: ${formatterDatoTilNorsk(periode.fom)} - ${formatterDatoTilNorsk(periode.tom)}`}
        </Nav.Checkbox>
      ))}
    </Nav.CheckboxGroup>
  );
}

export default TidligereMedlemskap;
