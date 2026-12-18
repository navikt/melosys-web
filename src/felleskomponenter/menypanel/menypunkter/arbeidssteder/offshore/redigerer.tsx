import { useSelector } from "react-redux";
import { KTObject } from "@navikt/melosys-kodeverk";

import * as KV from "../../../../../kodeverk";
import * as Nav from "../../../../../navFrontend";
import * as reduxFelt from "../../../../skjema";
import { landkoderSelectors } from "../../../../../ducks/landkoder";

import MKV from "../../../../../melosyskodeverk";

import Sletterad from "../sletterad";

import { EnRedigeringsknappListeRedigerer } from "../../editerbartElementListe";

function Redigerer({
  felt: Skjema = reduxFelt,
  redigerbart,
  overordnetFeltNavn,
  slett,
}: EnRedigeringsknappListeRedigerer<KV.Form.ArbeidsstedOffshore>) {
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);
  return (
    <div>
      <Nav.Row>
        <Nav.Column xs="7">
          <Skjema.Input
            label="Navn på innretning"
            feltNavn={`${overordnetFeltNavn}.enhetNavn`}
            disabled={!redigerbart}
          />
        </Nav.Column>
      </Nav.Row>
      <Nav.Row>
        <Nav.Column xs="7">
          <Skjema.RadioGroup
            legend="Type innretning"
            name={`${overordnetFeltNavn}.innretningstype`}
            readOnly={!redigerbart}
          >
            {MKV.KTObjects.innretningstyper.map((type: KTObject) => (
              <Nav.Radio key={type.kode} value={type.kode}>
                {type.term}
              </Nav.Radio>
            ))}
          </Skjema.RadioGroup>
        </Nav.Column>
        <Nav.Column xs="5">
          <Skjema.LandVelger
            land={land}
            visLandkode
            label="Lands sokkel"
            feltNavn={`${overordnetFeltNavn}.innretningLandkode`}
            disabled={!redigerbart}
          />
        </Nav.Column>
      </Nav.Row>
      <Sletterad onClick={slett} />
    </div>
  );
}

export default Redigerer;
