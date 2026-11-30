import { ReactNode } from "react";
import { Control, FieldValues, useWatch } from "react-hook-form";

import * as Nav from "../../navFrontend";
import Checkbox from "./checkbox";
import Datovelger from "./datovelger";

interface PeriodeForkorterProps {
  control: Control<FieldValues>;
  redigerbart: boolean;
  checkboxFeltnavn: string;
  checkboxLabel: string;
  fomFeltnavn: string;
  tomFeltnavn: string;
  fomLabel?: ReactNode;
  tomLabel?: ReactNode;
  minDate?: Date;
  maxDate?: Date;
  onCheckedChange?: (checked: boolean) => void;
  onFomChange?: (dato: string) => void;
  onTomChange?: (dato: string) => void;
}

/** Sjekkboks for kortere periode, med start- og sluttdato når den er krysset av */
function PeriodeForkorter({
  control,
  redigerbart,
  checkboxFeltnavn,
  checkboxLabel,
  fomFeltnavn,
  tomFeltnavn,
  fomLabel = "Startdato",
  tomLabel = "Sluttdato",
  minDate,
  maxDate,
  onCheckedChange,
  onFomChange,
  onTomChange,
}: PeriodeForkorterProps) {
  const forkortPeriode = useWatch({ control, name: checkboxFeltnavn });

  return (
    <div>
      <Nav.Row className={checkboxFeltnavn}>
        <Nav.Column xs="8">
          <Checkbox
            name={checkboxFeltnavn}
            control={control}
            label={checkboxLabel}
            readOnly={!redigerbart}
            onChange={(event) => onCheckedChange?.(event.target.checked)}
          />
        </Nav.Column>
      </Nav.Row>
      {forkortPeriode && (
        <Nav.Row>
          <Nav.Column xs="3">
            <Datovelger
              name={fomFeltnavn}
              control={control}
              label={fomLabel}
              readOnly={!redigerbart}
              onChange={onFomChange}
            />
          </Nav.Column>
          <Nav.Column xs="3">
            <Datovelger
              name={tomFeltnavn}
              control={control}
              label={tomLabel}
              readOnly={!redigerbart}
              minDate={minDate}
              maxDate={maxDate}
              onChange={onTomChange}
            />
          </Nav.Column>
        </Nav.Row>
      )}
    </div>
  );
}

export default PeriodeForkorter;
