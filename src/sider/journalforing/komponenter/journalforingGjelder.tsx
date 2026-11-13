import { useFormContext } from "react-hook-form";
import { HStack } from "@navikt/ds-react";

import MKV from "../../../melosyskodeverk";
import * as Ikoner from "../../../resources/images";
import * as KV from "../../../kodeverk";
import * as Nav from "../../../navFrontend";

import Komponent from "./komponent";
import KontrollertRadioGroup from "./kontrollertRadioGroup";
import { EnkelNavBox } from "../../../felleskomponenter/enkelNavBox";

import "./journalforingGjelder.less";

const { BRUKER, VIRKSOMHET } = MKV.Koder.aktoersroller;

interface JournalforingGjelderProps {
  hovedpart: string;
  journalpostBrukerID?: string | null;
  journalpostVirksomhetOrgnr?: string | null;
  onChange?: (hovedpart: string) => void;
}

function JournalforingGjelder({
  hovedpart,
  journalpostBrukerID,
  journalpostVirksomhetOrgnr,
  onChange,
}: JournalforingGjelderProps) {
  const { setValue } = useFormContext();

  const hovedpartEndret = (nyHovedpart: string) => {
    [
      "sakstype",
      "sakstema",
      "behandlingstema",
      "behandlingstype",
      "avsenderID",
      "avsenderNavn",
      "avsenderType",
    ].forEach((felt) => setValue(felt, null));
    if (nyHovedpart === BRUKER) {
      setValue("brukerID", journalpostBrukerID ?? null);
      setValue("virksomhetOrgnr", null);
      setValue("virksomhetNavn", null);
    } else {
      setValue("virksomhetOrgnr", journalpostVirksomhetOrgnr ?? null);
      setValue("brukerID", null);
      setValue("brukerNavn", null);
    }
    if (onChange) onChange(nyHovedpart);
  };

  return (
    <Komponent
      ikon={Ikoner.FindAccount}
      tittel="Hvem skal dokumentet journalføres på?"
      innhold={
        <KontrollertRadioGroup
          name="hovedpart"
          onChange={hovedpartEndret}
          legend=""
          hideLegend
          size="medium"
          className="horisontal_radiogruppe"
        >
          <HStack gap="space-12" justify="space-between">
            <EnkelNavBox focused={hovedpart === BRUKER}>
              <Nav.Radio value={BRUKER} id={BRUKER}>
                {KV.kodeTilTerm(BRUKER, MKV.KTObjects.aktoersroller)}
              </Nav.Radio>
            </EnkelNavBox>
            <EnkelNavBox focused={hovedpart === VIRKSOMHET}>
              <Nav.Radio value={VIRKSOMHET} id={VIRKSOMHET}>
                {KV.kodeTilTerm(VIRKSOMHET, MKV.KTObjects.aktoersroller)}
              </Nav.Radio>
            </EnkelNavBox>
          </HStack>
        </KontrollertRadioGroup>
      }
    />
  );
}

export default JournalforingGjelder;
