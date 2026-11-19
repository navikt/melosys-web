import { ComponentProps } from "react";
import { Controller, UseControllerProps } from "react-hook-form";
import { getErrorMessage } from "./misc/mapFeilmelding";
import SingleSelectPlain from "../singleSelect";

type SingleSelectProps = Omit<ComponentProps<typeof SingleSelectPlain>, "value" | "onChange" | "onBlur"> &
  UseControllerProps & {
    /** Kalles med tom streng når valgt verdi fjernes */
    onChange?: (value: string) => void;
  };

function SingleSelect({ name, control, onChange, feil, ...rest }: SingleSelectProps) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, formState }) => (
        <SingleSelectPlain
          {...rest}
          value={field.value}
          onChange={(verdi) => {
            field.onChange(verdi);
            if (onChange) onChange(verdi);
          }}
          onBlur={field.onBlur}
          feil={feil ?? getErrorMessage(field, formState)}
        />
      )}
    />
  );
}

export default SingleSelect;
