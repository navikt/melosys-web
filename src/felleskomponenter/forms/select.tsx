import { ReactElement, forwardRef, ReactNode, ComponentProps } from "react";
import { Controller, UseControllerProps } from "react-hook-form";
import * as Nav from "../../navFrontend";
import { getErrorMessage } from "./misc/mapFeilmelding";
import { RegisterHookFormProps } from "./misc/reacthookProps";

interface SelectComponentProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size" | "multiple"> {
  label?: string | ReactElement;
  emptyFieldDisabled?: boolean;
  children: ReactNode | ReactNode[];
  onChange?: (value: any) => void;
  size?: "small" | "medium";
  className?: string;
  hideLabel?: boolean;
  error?: ReactNode;
  readOnly?: boolean;
  errorId?: string;
  id?: string;
}

type SelectInnerComponentProps = ComponentProps<typeof Nav.Select> & RegisterHookFormProps;

function SelectInnerComponent({ children, ...rest }: SelectInnerComponentProps) {
  return <Nav.Select {...rest}>{children}</Nav.Select>;
}

const Select = forwardRef<HTMLSelectElement, SelectComponentProps & UseControllerProps>(
  (
    {
      name,
      readOnly,
      control,
      shouldUnregister,
      label,
      emptyFieldDisabled,
      onChange,
      children,
      className,
      size,
      error,
      ...rest
    }: SelectComponentProps & UseControllerProps,
    _ref: any,
  ) => {
    return (
      <Controller
        name={name}
        control={control}
        shouldUnregister={shouldUnregister}
        render={({ field, formState }) => (
          <SelectInnerComponent
            {...field}
            {...rest}
            value={field.value ?? ""}
            readOnly={readOnly}
            label={label}
            onChange={(event: any) => {
              field.onChange(event);
              if (onChange) onChange(event?.target?.value);
            }}
            error={error ?? getErrorMessage(field, formState)}
            size={size}
            className={className ?? ""}
          >
            <option disabled={emptyFieldDisabled} value="">
              Velg...
            </option>
            {children}
          </SelectInnerComponent>
        )}
      />
    );
  },
);

export default Select;
