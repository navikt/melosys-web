import { useWatch } from "react-hook-form";

import * as Forms from "../../../../felleskomponenter/forms";
import * as Nav from "../../../../navFrontend";

interface AvsenderAnnenPersonEllerVirksomhetProps {
  hentOgVisAvsender: (ident: string) => void;
}

function AvsenderAnnenPersonEllerVirksomhet({ hentOgVisAvsender }: AvsenderAnnenPersonEllerVirksomhetProps) {
  const avsenderNavn = useWatch({ name: "avsenderNavn" });

  return (
    <div className="avsender">
      <Forms.FellesInputFnrDnrOrgnrSaksnr
        name="avsenderID"
        label="F.nr./d-nr. eller org.nr."
        onChange={hentOgVisAvsender}
        className="avsender__input"
      />
      <div className="avsender__navn">
        <Nav.BodyLong weight="semibold" size="small" className="avsender__navn__label">
          Navn:{" "}
        </Nav.BodyLong>
        <Nav.BodyLong size="small">{avsenderNavn || ""}</Nav.BodyLong>
      </div>
    </div>
  );
}

export default AvsenderAnnenPersonEllerVirksomhet;
