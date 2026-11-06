import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { HStack } from "@navikt/ds-react";
import { KTObject } from "@navikt/melosys-kodeverk";

import * as Nav from "../../../navFrontend";
import * as Forms from "../../forms";
import { EnkelNavBox } from "../../enkelNavBox";
import { FagsakOppsummering } from "../../../services/modules/types";

import EnkeltSak from "../enkeltSak";
import OpprettSak from "./opprettSak";
import KnyttTilSak from "./knyttTilSak";

import "../fagsakVelger.less";

const EKSISTERENDE = "Eksisterende sak";
const OPPRETT = "Opprett ny sak";

interface FagsakVelgerProps {
  fagsakListe: FagsakOppsummering[];
  landkoder: KTObject[];
  nullstillFormVerdier: () => void;
}

/**
 * React-hook-form-utgave av FagsakVelger for opprett ny sak. Må brukes inne i en FormProvider.
 * Journalføring bruker fortsatt redux-form-utgaven i mappen over.
 */
function FagsakVelger({ fagsakListe, landkoder, nullstillFormVerdier }: FagsakVelgerProps) {
  const [valgtVisning, setValgtVisning] = useState(EKSISTERENDE);
  const { setValue } = useFormContext();
  const ingenSakerFinnes = fagsakListe.length === 0;

  useEffect(() => {
    nullstillFormVerdier();
  }, [valgtVisning]);

  useEffect(() => {
    if (valgtVisning === OPPRETT || ingenSakerFinnes) {
      setValue("saksnummer", "-1");
    } else if (valgtVisning === EKSISTERENDE) {
      setValue("saksnummer", "");
    }
  }, [ingenSakerFinnes, valgtVisning]);

  const radioValg = fagsakListe.map((sak) => ({
    value: sak.saksnummer,
    innhold: <EnkeltSak sak={sak} landkoder={landkoder} />,
    footer: <KnyttTilSak sak={sak} />,
  }));

  return (
    <div className="fagsakVelger">
      {ingenSakerFinnes ? (
        <>
          <Nav.Alert variant="info">Ingen eksisterende saker funnet. Du må opprette en ny sak.</Nav.Alert>
          <OpprettSak />
        </>
      ) : (
        <Nav.RadioGroup
          name="valgtVisning-radiogroup"
          defaultValue={valgtVisning}
          onChange={setValgtVisning}
          legend=""
          hideLegend
          size="medium"
          className="horisontal_radiogruppe"
        >
          <HStack gap="space-12" justify="space-between">
            <EnkelNavBox focused={valgtVisning === EKSISTERENDE}>
              <Nav.Radio value={EKSISTERENDE}>{EKSISTERENDE}</Nav.Radio>
            </EnkelNavBox>

            <EnkelNavBox focused={valgtVisning === OPPRETT}>
              <Nav.Radio value={OPPRETT}>{OPPRETT}</Nav.Radio>
            </EnkelNavBox>
          </HStack>
        </Nav.RadioGroup>
      )}

      {valgtVisning === EKSISTERENDE && (
        <Forms.CustomRadioPanelGruppe
          name="saksnummer"
          radios={radioValg}
          begrensVisteRadios
          onChange={nullstillFormVerdier}
          className="marginMellomCustomRadioPaneler"
        />
      )}
      {valgtVisning === OPPRETT && <OpprettSak />}
    </div>
  );
}

export default FagsakVelger;
