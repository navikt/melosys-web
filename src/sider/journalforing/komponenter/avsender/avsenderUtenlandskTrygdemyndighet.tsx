import { useWatch } from "react-hook-form";

import * as Forms from "../../../../felleskomponenter/forms";
import * as Nav from "../../../../navFrontend";
import * as KV from "../../../../kodeverk";

import MKV from "../../../../melosyskodeverk";
import { sorterLandOgGjørOmTilStoreForbokstaver } from "../../../../utils/land";

interface AvsenderUtenlandskTrygdemyndighetProps {
  fullmektigLandEndret: (landkode: string) => void;
}

const landkoderTilUtenlandskTrygdemyndighet = sorterLandOgGjørOmTilStoreForbokstaver(
  MKV.Kodekombinasjoner.unikeAvtaleland,
);

function AvsenderUtenlandskTrygdemyndighet({ fullmektigLandEndret }: AvsenderUtenlandskTrygdemyndighetProps) {
  const utenlandskTrygdemyndighetLandkode = useWatch({ name: "utenlandskTrygdemyndighetLandkode" });

  return (
    <div className="avsender">
      <Forms.LandVelger
        name="utenlandskTrygdemyndighetLandkode"
        label="Land"
        onChange={fullmektigLandEndret}
        className="avsender__input"
        land={landkoderTilUtenlandskTrygdemyndighet}
        visLandkode
      />
      <div className="avsender__navn">
        <Nav.BodyLong weight="semibold" size="small" className="avsender__navn__label">
          Avsender:
        </Nav.BodyLong>
        {utenlandskTrygdemyndighetLandkode && (
          <Nav.BodyLong size="small">
            Trygdemyndighet i {KV.kodeTilTerm(utenlandskTrygdemyndighetLandkode, landkoderTilUtenlandskTrygdemyndighet)}
          </Nav.BodyLong>
        )}
      </div>
    </div>
  );
}

export default AvsenderUtenlandskTrygdemyndighet;
