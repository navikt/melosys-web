import { useEffect } from "react";
import { useFormContext } from "react-hook-form";

import * as Nav from "../../../navFrontend";
import * as KV from "../../../kodeverk";
import MKV from "../../../melosyskodeverk";

import KontrollertRadioGroup from "./kontrollertRadioGroup";

const { BRUKER, AVSENDER, INGEN } = MKV.Koder.forvaltningsmeldingMottaker;

export interface AdresseOpplysninger {
  harBrukerAdresse: boolean;
  harAvsenderAdresse: boolean;
}

interface SendForvaltningsMeldingProps {
  avsenderType: string;
  adresseOpplysninger: AdresseOpplysninger;
}

function SendForvaltningsMelding({ avsenderType, adresseOpplysninger }: SendForvaltningsMeldingProps) {
  const { setValue } = useFormContext();

  useEffect(() => {
    setValue("forvaltningsmeldingMottaker", adresseOpplysninger.harBrukerAdresse ? BRUKER : INGEN);
  }, []);

  return (
    <div className="sendForvaltningsmelding">
      <KontrollertRadioGroup
        name="forvaltningsmeldingMottaker"
        legend="Skal melding om saksbehandlingtid sendes automatisk?"
      >
        <Nav.Radio disabled={!adresseOpplysninger.harBrukerAdresse} value={BRUKER}>
          Ja, melding skal sendes automatisk til <b>bruker</b>
        </Nav.Radio>
        {avsenderType === KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET && (
          <Nav.Radio disabled={!adresseOpplysninger.harAvsenderAdresse} value={AVSENDER}>
            Ja, melding skal sendes automatisk til <b>avsender</b>
          </Nav.Radio>
        )}
        <Nav.Radio value={INGEN}>Nei, jeg vil sende melding senere eller behandle saken innen kort tid</Nav.Radio>
      </KontrollertRadioGroup>

      {!adresseOpplysninger.harBrukerAdresse && (
        <Nav.Alert className="feilmelding" variant="warning">
          <Nav.BodyLong weight="semibold" size="small">
            Melding kan ikke sendes automatisk pga. manglende eller ugyldig adresse
          </Nav.BodyLong>
          <ul>
            <li>Avsender må enten registrere adresse i Folkeregisteret eller kontaktadresse via nav.no.</li>
          </ul>
        </Nav.Alert>
      )}
    </div>
  );
}

export default SendForvaltningsMelding;
