import { useFormContext, useWatch } from "react-hook-form";

import MKV from "../../../../melosyskodeverk";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Nav from "../../../../navFrontend";
import * as KV from "../../../../kodeverk";
import KontrollertRadioGroup from "../kontrollertRadioGroup";

import AvsenderUtenlandskTrygdemyndighet from "./avsenderUtenlandskTrygdemyndighet";
import AvsenderAnnenPersonEllerVirksomhet from "./avsenderAnnenPersonEllerVirksomhet";

import "./avsender.less";

interface AvsenderVelgerForBrukerProps {
  hentOgVisAvsender: (ident: string) => void;
  mottaksKanalErElektronisk: boolean;
}

function AvsenderVelgerForBruker({ hentOgVisAvsender, mottaksKanalErElektronisk }: AvsenderVelgerForBrukerProps) {
  const { setValue, getValues } = useFormContext();
  const avsenderType = useWatch({ name: "avsenderType" });

  const settAvsender = (avsenderID: string | null, avsenderNavn: string | null) => {
    setValue("avsenderID", avsenderID);
    setValue("avsenderNavn", avsenderNavn);
  };

  const avsenderTypeEndret = (nyAvsenderType: string) => {
    if (nyAvsenderType !== MKV.Koder.avsendertyper.UTENLANDSK_TRYGDEMYNDIGHET) {
      setValue("sakstype", null);
      setValue("utenlandskTrygdemyndighetLandkode", null);
    }
    if (nyAvsenderType === MKV.Koder.avsendertyper.PERSON) {
      settAvsender(getValues("brukerID"), getValues("brukerNavn"));
    } else {
      settAvsender(null, null);
    }
  };

  const fullmektigLandEndret = (landkode: string) => {
    settAvsender(
      landkode || null,
      landkode ? `Trygdemyndighet i ${KV.kodeTilTerm(landkode, MKV.Kodekombinasjoner.unikeAvtaleland)}` : null,
    );
    if (
      KV.erKodeIListe(landkode, MKV.KTObjects.trygdeavtale_myndighetsland) &&
      !KV.erKodeIListe(landkode, MKV.Kodekombinasjoner.landSomErTrygdeavtaleMyndighetslandOgEuEøsLand)
    ) {
      setValue("sakstype", MKV.Koder.sakstyper.TRYGDEAVTALE);
    }
    if (
      KV.erKodeIListe(landkode, MKV.KTObjects.landkoder) &&
      !KV.erKodeIListe(landkode, MKV.Kodekombinasjoner.landSomErTrygdeavtaleMyndighetslandOgEuEøsLand)
    ) {
      setValue("sakstype", MKV.Koder.sakstyper.EU_EOS);
    }
  };

  return (
    <div>
      <KontrollertRadioGroup
        legend="Hvem er avsender?"
        name="avsenderType"
        size="medium"
        readOnly={mottaksKanalErElektronisk}
        onChange={avsenderTypeEndret}
      >
        <Nav.Radio value={MKV.Koder.avsendertyper.PERSON}>Bruker</Nav.Radio>
        <Nav.Radio value={KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET}>Annen person eller virksomhet</Nav.Radio>
        {avsenderType === KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET && (
          <AvsenderAnnenPersonEllerVirksomhet hentOgVisAvsender={hentOgVisAvsender} />
        )}
        <Nav.Radio value={MKV.Koder.avsendertyper.UTENLANDSK_TRYGDEMYNDIGHET}>Utenlandsk trygdemyndighet</Nav.Radio>
        {avsenderType === MKV.Koder.avsendertyper.UTENLANDSK_TRYGDEMYNDIGHET && (
          <AvsenderUtenlandskTrygdemyndighet fullmektigLandEndret={fullmektigLandEndret} />
        )}
        <Nav.Radio value={KV.AvsenderTyper.FRITEKST}>Fritekst</Nav.Radio>
        {avsenderType === KV.AvsenderTyper.FRITEKST && <Forms.Input label="" hideLabel name="avsenderNavn" />}
      </KontrollertRadioGroup>
    </div>
  );
}

export default AvsenderVelgerForBruker;
