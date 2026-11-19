import { ReactNode } from "react";
import { KTObject } from "@navikt/melosys-kodeverk";

import { lagLandOptions } from "../../landVelger";
import SingleSelect from "../input/singleSelect";
import MultiSelect from "../input/multiselect";

interface FellesProps {
  feltNavn: string;
  label: ReactNode;
  /** Landene som kan velges */
  land: KTObject[];
  /** Vis landkode bak navnet, f.eks. «Sverige (SE)» */
  visLandkode?: boolean;
  disabled?: boolean;
  className?: string;
  /** Brukes som skjult label når label er tom */
  "aria-label"?: string;
}

type LandVelgerProps = FellesProps &
  (
    | { multiple?: false; onChange?: (landkode?: string) => void }
    | { multiple: true; onChange?: (landkoder: string[]) => void }
  );

/** Landvelger koblet til redux-form */
function LandVelger(props: LandVelgerProps) {
  const { feltNavn, label, land, visLandkode, disabled = false, className } = props;
  const ariaLabel = props["aria-label"];
  const options = lagLandOptions(land, visLandkode);

  if (props.multiple) {
    return (
      <MultiSelect
        feltNavn={feltNavn}
        label={label}
        aria-label={ariaLabel}
        className={className}
        options={options}
        redigerbart={!disabled}
        onChange={props.onChange}
      />
    );
  }

  const { onChange } = props;
  return (
    <SingleSelect
      feltNavn={feltNavn}
      label={label}
      aria-label={ariaLabel}
      className={className}
      options={options}
      disabled={disabled}
      onChange={(landkode) => onChange?.(landkode || undefined)}
    />
  );
}

export default LandVelger;
