import { ReactNode } from "react";
import { UseControllerProps } from "react-hook-form";
import { KTObject } from "@navikt/melosys-kodeverk";

import { lagLandOptions } from "../landVelger";
import SingleSelect from "./singleSelect";
import MultiSelect from "./multiselect";

type FellesProps = UseControllerProps & {
  label: ReactNode;
  /** Landene som kan velges */
  land: KTObject[];
  /** Vis landkode bak navnet, f.eks. «Sverige (SE)» */
  visLandkode?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  /** Brukes som skjult label når label er tom */
  "aria-label"?: string;
};

type LandVelgerProps = FellesProps &
  (
    | { multiple?: false; onChange?: (landkode: string) => void }
    | { multiple: true; onChange?: (landkoder: string[]) => void }
  );

/** Landvelger koblet til react-hook-form */
function LandVelger(props: LandVelgerProps) {
  const { land, visLandkode, multiple, disabled, readOnly, ...rest } = props;
  const options = lagLandOptions(land, visLandkode);

  if (multiple) {
    const { onChange, ...multiRest } = rest as Omit<FellesProps, "land"> & { onChange?: (l: string[]) => void };
    return <MultiSelect {...multiRest} options={options} redigerbart={!disabled && !readOnly} onChange={onChange} />;
  }

  const { onChange, ...singleRest } = rest as Omit<FellesProps, "land"> & { onChange?: (l: string) => void };
  return <SingleSelect {...singleRest} options={options} disabled={disabled} readOnly={readOnly} onChange={onChange} />;
}

export default LandVelger;
