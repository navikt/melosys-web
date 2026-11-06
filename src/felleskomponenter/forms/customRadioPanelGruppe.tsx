import { ReactNode } from "react";
import { Controller, FieldValues } from "react-hook-form";

import { CustomRadioPanelGruppe as CustomRadioPanelGruppeVisning } from "../skjema/customRadioPanelGruppe/customRadioPanelGruppe";
import { ReactHookFormControllerProps } from "./misc/reacthookProps";
import { getErrorMessage } from "./misc/mapFeilmelding";

interface CustomRadioPanelGruppeProps {
  radios: Array<{ value: string; innhold: ReactNode; footer?: ReactNode }>;
  legend?: string;
  onChange?: (value: string) => void;
  begrensVisteRadios?: boolean;
  className?: string;
}

function CustomRadioPanelGruppe<TFieldValues extends FieldValues = FieldValues>({
  name,
  control,
  onChange,
  ...rest
}: CustomRadioPanelGruppeProps & ReactHookFormControllerProps<TFieldValues>) {
  return (
    <Controller<TFieldValues>
      name={name}
      control={control}
      render={({ field, formState }) => (
        <CustomRadioPanelGruppeVisning
          {...rest}
          feltNavn={name}
          value={field.value}
          onChange={(value: string) => {
            field.onChange(value);
            if (onChange) onChange(value);
          }}
          feil={getErrorMessage(field, formState)}
        />
      )}
    />
  );
}

export default CustomRadioPanelGruppe;
