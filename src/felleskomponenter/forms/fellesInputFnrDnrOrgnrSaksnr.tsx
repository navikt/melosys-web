import { Controller, FieldValues } from "react-hook-form";

import {
  EnkelFellesInputFnrDnrOrgnrSaksnr,
  FellesInputFnrDnrOrgnrSaksnrProps,
} from "../enkelFellesInputFnrDnrOrgnrSaksnr";
import { ReactHookFormControllerProps } from "./misc/reacthookProps";
import { getErrorMessage } from "./misc/mapFeilmelding";

type Props<TFieldValues extends FieldValues> = Omit<
  FellesInputFnrDnrOrgnrSaksnrProps,
  "name" | "value" | "onChange" | "onBlur" | "error"
> &
  ReactHookFormControllerProps<TFieldValues> & {
    onChange?: (ident: string) => void;
  };

function FellesInputFnrDnrOrgnrSaksnr<TFieldValues extends FieldValues = FieldValues>({
  name,
  control,
  onChange,
  ...rest
}: Props<TFieldValues>) {
  return (
    <Controller<TFieldValues>
      name={name}
      control={control}
      render={({ field, formState }) => (
        <EnkelFellesInputFnrDnrOrgnrSaksnr
          {...rest}
          name={field.name}
          value={field.value ?? ""}
          onChange={(ident) => {
            field.onChange(ident);
            if (onChange) onChange(ident);
          }}
          onBlur={field.onBlur}
          error={getErrorMessage(field, formState)}
        />
      )}
    />
  );
}

export default FellesInputFnrDnrOrgnrSaksnr;
