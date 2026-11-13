import { useFormContext, useWatch } from "react-hook-form";

import MKV from "../../../../melosyskodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Nav from "../../../../navFrontend";
import * as KV from "../../../../kodeverk";
import KontrollertRadioGroup from "../kontrollertRadioGroup";

interface AvsenderVelgerForVirksomhetProps {
  mottaksKanalErElektronisk: boolean;
}

export function AvsenderVelgerForVirksomhet({ mottaksKanalErElektronisk }: AvsenderVelgerForVirksomhetProps) {
  const { setValue, getValues } = useFormContext();
  const avsenderType = useWatch({ name: "avsenderType" });

  const avsenderTypeEndret = (nyAvsenderType: string) => {
    const erVirksomhet = nyAvsenderType === MKV.Koder.avsendertyper.ORGANISASJON;
    setValue("avsenderID", erVirksomhet ? getValues("virksomhetOrgnr") : null);
    setValue("avsenderNavn", erVirksomhet ? getValues("virksomhetNavn") : null);
  };

  return (
    <KontrollertRadioGroup
      legend="Hvem er avsender?"
      name="avsenderType"
      size="medium"
      readOnly={mottaksKanalErElektronisk}
      onChange={avsenderTypeEndret}
    >
      <Nav.Radio value={MKV.Koder.avsendertyper.ORGANISASJON}>Virksomhet</Nav.Radio>
      <Nav.Radio value={KV.AvsenderTyper.FRITEKST}>Fritekst</Nav.Radio>
      {avsenderType === KV.AvsenderTyper.FRITEKST && <Forms.Input label="" hideLabel name="avsenderNavn" />}
    </KontrollertRadioGroup>
  );
}
