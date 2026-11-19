import { ComponentProps } from "react";
import { Field, WrappedFieldProps } from "redux-form";

import * as SkjemaUtils from "../utils";

import SingleSelectPlain from "../../singleSelect";

type SingleSelectBaseProps = Omit<
  ComponentProps<typeof SingleSelectPlain>,
  "value" | "onChange" | "feil" | "onBlur"
> & {
  /** Kalles med tom streng når valgt verdi fjernes */
  onChange?: (value: string) => void;
};

function InnerSingleSelect({ input, meta, onChange, ...rest }: SingleSelectBaseProps & WrappedFieldProps) {
  const feil = meta.touched ? SkjemaUtils.mapReduxFormFeilTilNavFeil(meta) : undefined;

  return (
    <SingleSelectPlain
      {...rest}
      value={input.value}
      onChange={(verdi) => {
        input.onChange(verdi);
        if (onChange) onChange(verdi);
      }}
      // Uten argument, ellers lagrer redux-form teksten i inputfeltet som verdi
      onBlur={() => input.onBlur(undefined)}
      feil={feil}
    />
  );
}

type SingleSelectProps = SingleSelectBaseProps & {
  feltNavn: string;
};

function SingleSelect({ feltNavn, ...rest }: SingleSelectProps) {
  return <Field name={feltNavn} component={InnerSingleSelect} props={rest} />;
}

export default SingleSelect;
