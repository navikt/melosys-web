import { ComponentProps } from "react";
import { Controller, UseControllerProps } from "react-hook-form";
import * as Nav from "../../navFrontend";

import { getErrorMessage } from "./misc/mapFeilmelding";

type TextareaProps = Omit<ComponentProps<typeof Nav.Textarea>, "name" | "value" | "defaultValue"> & UseControllerProps;

function Textarea({ name, control, maxLength = 500, error, ...rest }: TextareaProps) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, formState }) => (
        <Nav.Textarea
          {...field}
          {...rest}
          value={field.value ?? ""}
          maxLength={maxLength}
          error={error ?? getErrorMessage(field, formState)}
        />
      )}
    />
  );
}

export default Textarea;
