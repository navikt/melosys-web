import { ComponentProps } from "react";
import { useController } from "react-hook-form";

import * as Nav from "../../../navFrontend";

type KontrollertRadioGroupProps = Omit<ComponentProps<typeof Nav.RadioGroup>, "value" | "defaultValue" | "onChange"> & {
  name: string;
  onChange?: (value: string) => void;
};

/** Radiogruppe som alltid viser verdien i skjemaet, også når den endres med setValue. */
function KontrollertRadioGroup({ name, onChange, ...rest }: KontrollertRadioGroupProps) {
  const { field } = useController({ name });

  return (
    <Nav.RadioGroup
      {...rest}
      name={name}
      value={field.value ?? ""}
      onChange={(value: string) => {
        field.onChange(value);
        onChange?.(value);
      }}
    />
  );
}

export default KontrollertRadioGroup;
