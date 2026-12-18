import { FieldArray, WrappedFieldArrayProps } from "redux-form";
import { useFormContext, useWatch } from "react-hook-form";
import * as rhfFelt from "../../../editerbartElementListe/rhfFelt";

import * as reduxFelt from "../../../../../skjema";
import * as Nav from "../../../../../../navFrontend";
import * as Ikoner from "../../../../../../resources/images";
import * as Mui from "../../../../../ui";
import * as Symboler from "../../../symboler";

import bem from "../../../../../../bemUtils";
import "./adresselinjer.less";

const adresselinjerCls = bem("adresselinjer");

type InnerAdresselinjerProps = {
  fields: Pick<WrappedFieldArrayProps<string>["fields"], "push" | "remove" | "getAll">;
  felt?: typeof rhfFelt | typeof reduxFelt;
  redigerbart: boolean;
};

function InnerAdresselinjer(props: InnerAdresselinjerProps) {
  const { redigerbart, fields, felt: Skjema = reduxFelt } = props;
  const { push, remove, getAll } = fields;
  const felter = getAll();
  const leggTilTomtFelt = () => push("");

  return (
    <div className={adresselinjerCls.block}>
      <Nav.BodyLong size="small">Fullstendig adresse</Nav.BodyLong>
      {felter &&
        felter.map((felt, index) => (
          <Nav.Row key={index} className={adresselinjerCls.element("adresselinje")}>
            <Nav.Column xs="9">
              <Skjema.Input
                label={`Adresselinje ${index + 1}`}
                hideLabel
                feltNavn={`representantIUtlandet.adresselinjer[${index}]`}
                disabled={!redigerbart}
                placeholder={`Adresselinje ${index + 1}`}
              />
            </Nav.Column>
            {redigerbart && (
              <Symboler.Slett onClick={() => remove(index)} className={adresselinjerCls.element("slett_symbol")} />
            )}
          </Nav.Row>
        ))}
      {redigerbart && felter && felter.length < 4 && (
        <Nav.Row>
          <Nav.Column xs="9" className={adresselinjerCls.element("leggTil_symbol")}>
            <Mui.Lenkeknapp onClick={leggTilTomtFelt} ikon={Ikoner.Add}>
              Legg til adresselinje
            </Mui.Lenkeknapp>
          </Nav.Column>
        </Nav.Row>
      )}
    </div>
  );
}

interface AdresselinjerProps {
  redigerbart: boolean;
}

export function AdresselinjerRHF({ redigerbart }: AdresselinjerProps) {
  const name = "representantIUtlandet.adresselinjer";
  const { setValue } = useFormContext();
  const linjer: string[] = useWatch({ name }) ?? [];
  const oppdater = (verdi: string[]) => setValue(name, verdi, { shouldDirty: true, shouldValidate: true });
  return (
    <InnerAdresselinjer
      redigerbart={redigerbart}
      felt={rhfFelt}
      fields={{
        getAll: () => linjer,
        push: (verdi) => oppdater([...linjer, verdi]),
        remove: (indeks) => oppdater(linjer.filter((_, i) => i !== indeks)),
      }}
    />
  );
}

function Adresselinjer({ ...rest }: AdresselinjerProps) {
  return <FieldArray name="representantIUtlandet.adresselinjer" component={InnerAdresselinjer} props={rest} />;
}

export default Adresselinjer;
