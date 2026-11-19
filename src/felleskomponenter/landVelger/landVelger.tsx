import { ReactNode } from "react";
import { KTObject } from "@navikt/melosys-kodeverk";

import * as Utils from "../../utils";
import SingleSelect from "../singleSelect";
import MultiSelect, { OptionBase } from "../multiSelect";

export interface LandVelgerFellesProps {
  label: ReactNode;
  /** Landene som kan velges */
  land: KTObject[];
  /** Vis landkode bak navnet, f.eks. «Sverige (SE)» */
  visLandkode?: boolean;
  feil?: string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  /** Brukes som skjult label når label er tom */
  "aria-label"?: string;
}

interface EnkeltLandProps {
  multiple?: false;
  value: string | null | undefined;
  /** Kalles med tom streng når valgt land fjernes */
  onChange(landkode: string): void;
  onBlur?(): void;
}

interface FlereLandProps {
  multiple: true;
  value: string[];
  onChange(landkoder: string[]): void;
}

export type LandVelgerProps = LandVelgerFellesProps & (EnkeltLandProps | FlereLandProps);

export const lagLandOptions = (land: KTObject[], visLandkode = false): OptionBase[] =>
  land.map((l) => ({ value: l.kode, label: visLandkode ? Utils.land.landTekstFormat(l) : l.term! }));

function LandVelger(props: LandVelgerProps) {
  const { label, land, visLandkode, feil, disabled, readOnly, className } = props;
  const ariaLabel = props["aria-label"];
  const options = lagLandOptions(land, visLandkode);

  if (props.multiple) {
    const { value, onChange } = props;
    return (
      <MultiSelect
        label={label}
        aria-label={ariaLabel}
        className={className}
        options={options}
        values={value}
        onChange={(valgte) => onChange(valgte.map(({ value: landkode }) => landkode))}
        feil={feil}
        redigerbart={!disabled && !readOnly}
      />
    );
  }

  const { value, onChange, onBlur } = props;
  return (
    <SingleSelect
      label={label}
      aria-label={ariaLabel}
      className={className}
      options={options}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      feil={feil}
      disabled={disabled}
      readOnly={readOnly}
    />
  );
}

export default LandVelger;
