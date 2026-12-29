import { useSelector } from "react-redux";
import * as KV from "../../../../../kodeverk";
import * as Nav from "../../../../../navFrontend";
import * as reduxFelt from "../../../../skjema";
import { landkoderSelectors } from "../../../../../ducks/landkoder";

import Sletterad from "../sletterad";

import { EnRedigeringsknappListeRedigerer } from "../../editerbartElementListe";

function Redigerer({
  felt: Skjema = reduxFelt,
  redigerbart,
  overordnetFeltNavn,
  slett,
  verdier,
}: EnRedigeringsknappListeRedigerer<KV.Form.ArbeidsstedFly>) {
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);
  return (
    <div>
      <Nav.Row>
        <Nav.Column xs="6">
          <Skjema.Input
            label="Navn på hjemmebase"
            feltNavn={`${overordnetFeltNavn}.hjemmebaseNavn`}
            disabled={!redigerbart}
          />
        </Nav.Column>
        <Nav.Column xs="6">
          <Skjema.LandVelger
            land={land}
            visLandkode
            label="Hjemmebasens land"
            feltNavn={`${overordnetFeltNavn}.hjemmebaseLand`}
            disabled={!redigerbart}
          />
        </Nav.Column>
      </Nav.Row>
      <Nav.Row>
        <Nav.Column xs="12">
          <Skjema.RadioGroup
            legend="Er dette hjemmebasen arbeidstakeren jobber fra til vanlig?"
            name={`${overordnetFeltNavn}.erVanligHjemmebase`}
            readOnly={!redigerbart}
          >
            <Nav.Radio value>Ja</Nav.Radio>
            <Nav.Radio value={false}>Nei</Nav.Radio>
          </Skjema.RadioGroup>
        </Nav.Column>
      </Nav.Row>
      {verdier?.erVanligHjemmebase === false && (
        <Nav.Row>
          <Nav.Column xs="6">
            <Skjema.Input
              label="Vanlig hjemmebase — navn"
              feltNavn={`${overordnetFeltNavn}.vanligHjemmebaseNavn`}
              disabled={!redigerbart}
            />
          </Nav.Column>
          <Nav.Column xs="6">
            <Skjema.LandVelger
              land={land}
              visLandkode
              label="Vanlig hjemmebase — land"
              feltNavn={`${overordnetFeltNavn}.vanligHjemmebaseLand`}
              disabled={!redigerbart}
            />
          </Nav.Column>
        </Nav.Row>
      )}
      <Sletterad onClick={slett} />
    </div>
  );
}

export default Redigerer;
