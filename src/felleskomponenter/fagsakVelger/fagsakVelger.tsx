import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { HStack } from "@navikt/ds-react";
import { KTObject } from "@navikt/melosys-kodeverk";

import * as Nav from "../../navFrontend";
import * as Forms from "../forms";
import { EnkelNavBox } from "../enkelNavBox";
import { Spinner } from "../spinner";
import { FagsakOppsummering } from "../../services/modules/types";

import EnkeltSak from "./enkeltSak";
import OpprettSak from "./opprettSak";
import KnyttTilSak from "./knyttTilSak";
import { OPPRETT_NY_SAK } from "./utils";

import "./fagsakVelger.less";

const EKSISTERENDE = "Eksisterende sak";
const OPPRETT = "Opprett ny sak";

interface FagsakVelgerProps {
  fagsakListe: FagsakOppsummering[];
  landkoder: KTObject[];
  nullstillFormVerdier: () => void;
  erJournalføring?: boolean;
  fagsakerHentes?: boolean;
}

/** Må brukes inne i en FormProvider. */
function FagsakVelger({
  fagsakListe,
  landkoder,
  nullstillFormVerdier,
  erJournalføring = false,
  fagsakerHentes = false,
}: FagsakVelgerProps) {
  const [valgtVisning, setValgtVisning] = useState(EKSISTERENDE);
  const { setValue } = useFormContext();
  const ingenSakerFinnes = fagsakListe.length === 0 && !fagsakerHentes;

  useEffect(() => {
    nullstillFormVerdier();
  }, [valgtVisning]);

  useEffect(() => {
    if (valgtVisning === OPPRETT || ingenSakerFinnes) {
      setValue("saksnummer", OPPRETT_NY_SAK);
    } else if (valgtVisning === EKSISTERENDE) {
      setValue("saksnummer", "");
    }
  }, [ingenSakerFinnes, valgtVisning]);

  const radioValg = fagsakListe.map((sak) => ({
    value: sak.saksnummer,
    innhold: <EnkeltSak sak={sak} landkoder={landkoder} />,
    footer: <KnyttTilSak sak={sak} erJournalføring={erJournalføring} />,
  }));

  return (
    <div className="fagsakVelger">
      {fagsakerHentes && <Spinner />}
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

      {!fagsakerHentes && valgtVisning === EKSISTERENDE && (
        <Forms.CustomRadioPanelGruppe
          name="saksnummer"
          radios={radioValg}
          begrensVisteRadios
          onChange={nullstillFormVerdier}
          className="marginMellomCustomRadioPaneler"
        />
      )}
      {!fagsakerHentes && valgtVisning === OPPRETT && <OpprettSak />}
    </div>
  );
}

export default FagsakVelger;
