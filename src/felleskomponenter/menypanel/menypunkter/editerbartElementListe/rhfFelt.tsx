import type { ComponentProps } from "react";
import { useWatch } from "react-hook-form";
import * as Forms from "../../../forms";

type Felt<T> = Omit<T, "name"> & { feltNavn: string };

export function Input({ feltNavn, ...props }: Felt<ComponentProps<typeof Forms.Input>>) {
  return <Forms.Input {...props} name={feltNavn} />;
}

type EnkeltLand = Extract<ComponentProps<typeof Forms.LandVelger>, { multiple?: false }>;
export function LandVelger({ feltNavn, ...props }: Felt<EnkeltLand>) {
  return <Forms.LandVelger {...props} name={feltNavn} />;
}

export function Checkbox({ feltNavn, disabled, ...props }: Felt<ComponentProps<typeof Forms.Checkbox>>) {
  return <Forms.Checkbox {...props} readOnly={disabled} name={feltNavn} />;
}

export function FellesInputFnrDnrOrgnrSaksnr({
  feltNavn,
  ...props
}: Felt<ComponentProps<typeof Forms.FellesInputFnrDnrOrgnrSaksnr>>) {
  return <Forms.FellesInputFnrDnrOrgnrSaksnr {...props} name={feltNavn} />;
}

export function RadioGroup(props: ComponentProps<typeof Forms.RadioGroup>) {
  const value = useWatch({ name: props.name });
  return <Forms.RadioGroup {...props} value={value ?? ""} />;
}
