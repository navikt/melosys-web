import { useSelector } from "react-redux";
import * as reduxFelt from "../../../../skjema";
import * as rhfFelt from "../../editerbartElementListe/rhfFelt";
import { landkoderSelectors } from "../../../../../ducks/landkoder";
import * as Nav from "../../../../../navFrontend";
import AdresselinjerRedux, { AdresselinjerRHF } from "./adresselinjer";

interface RedigererProps {
  redigerbart: boolean;
  rhf?: boolean;
}

function Redigerer({ redigerbart, rhf }: RedigererProps) {
  const Skjema = rhf ? rhfFelt : reduxFelt;
  const Adresselinjer = rhf ? AdresselinjerRHF : AdresselinjerRedux;
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);
  return (
    <div>
      <Nav.Row>
        <Nav.Column xs="9">
          <Skjema.Input
            disabled={!redigerbart}
            feltNavn="representantIUtlandet.representantNavn"
            label="Navn på arbeidssted/skip/innretning"
          />
        </Nav.Column>
      </Nav.Row>
      <Adresselinjer redigerbart={redigerbart} />
      <Nav.Row>
        <Nav.Column xs="9">
          <Skjema.LandVelger land={land} visLandkode disabled feltNavn="soknadsland.landkoder[0]" label="Land" />
        </Nav.Column>
      </Nav.Row>
    </div>
  );
}

export default Redigerer;
