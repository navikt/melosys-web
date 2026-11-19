import { ReactNode } from "react";
import { UNSAFE_Combobox as Combobox } from "@navikt/ds-react";
import { OptionBase } from "../multiSelect";

interface SingleSelectProps {
  label: ReactNode;
  value: string | null | undefined;
  /** Kalles med tom streng når valgt verdi fjernes */
  onChange(value: string): void;
  options: OptionBase[];
  feil?: ReactNode;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  onBlur?(): void;
  /** Brukes som skjult label når label er tom */
  "aria-label"?: string;
}

function SingleSelect(props: SingleSelectProps) {
  const { label, value, onChange, options, feil, disabled, readOnly, className, onBlur } = props;
  const ariaLabel = props["aria-label"];

  const harSynligLabel = label !== "" && label !== null && label !== undefined;

  return (
    <div className={className}>
      <Combobox
        shouldAutocomplete
        label={harSynligLabel ? label : ariaLabel}
        hideLabel={!harSynligLabel}
        size="small"
        options={options}
        selectedOptions={options.filter((option) => option.value === value)}
        onToggleSelected={(verdi, erValgt) => onChange(erValgt ? verdi : "")}
        disabled={disabled}
        readOnly={readOnly}
        error={feil}
        onBlur={() => onBlur?.()}
      />
    </div>
  );
}

export default SingleSelect;
