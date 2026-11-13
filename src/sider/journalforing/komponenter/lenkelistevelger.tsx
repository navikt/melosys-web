import { useEffect, useId, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import * as Forms from "../../../felleskomponenter/forms";
import * as Ikoner from "../../../resources/images";
import * as Nav from "../../../navFrontend";
import * as Mui from "../../../felleskomponenter/ui";

interface LenkeListeVelgerProps {
  name: string;
  muligeValg: { term: string }[];
  settUnderRedigering: (name: string, underRedigering: boolean) => void;
  visSlett?: boolean;
  slettTittel?: () => void;
}

function LenkeListeVelger({
  name,
  muligeValg,
  settUnderRedigering,
  visSlett = false,
  slettTittel,
}: LenkeListeVelgerProps) {
  const { setValue, getValues } = useFormContext();
  const tittel: string = useWatch({ name });
  const [lagretTittel, setLagretTittel] = useState<string | null>(null);
  const listeId = useId();
  const underRedigering = lagretTittel !== null;

  useEffect(() => {
    if (!underRedigering) return undefined;
    settUnderRedigering(name, true);
    return () => settUnderRedigering(name, false);
  }, [name, underRedigering]);

  const rediger = () => setLagretTittel(getValues(name));
  const avsluttRedigering = () => setLagretTittel(null);
  const avbryt = () => {
    setValue(name, lagretTittel);
    avsluttRedigering();
  };

  return (
    <Nav.Row>
      {underRedigering ? (
        <Nav.Column xs="12" className="tittelendring">
          <Forms.Input name={name} label="" hideLabel list={listeId} placeholder="Velg eller skriv inn egen tittel" />
          <datalist id={listeId}>
            {muligeValg.map(({ term }) => (
              <option key={term} value={term} />
            ))}
          </datalist>
          <Nav.Button
            type="button"
            variant="primary"
            disabled={!tittel}
            onClick={avsluttRedigering}
            className="knapper"
          >
            Lagre
          </Nav.Button>
          <Nav.Button type="button" variant="tertiary" onClick={avbryt} className="knapper">
            Avbryt
          </Nav.Button>
        </Nav.Column>
      ) : (
        <div className="dokumentvisning">
          <span>{tittel}</span>
          <div className="ikon-wrapper">
            {visSlett && slettTittel && <Mui.IkonKnapp ikon={Ikoner.Bin} onClick={slettTittel} ariaLabel="Slett" />}
            <Mui.IkonKnapp ikon={Ikoner.Pencil} onClick={rediger} ariaLabel="Rediger" />
          </div>
        </div>
      )}
    </Nav.Row>
  );
}

export default LenkeListeVelger;
