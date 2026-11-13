import { KeyboardEvent, ReactNode, useId, useState } from "react";
import { Controller, ControllerRenderProps, FieldValues, UseFormStateReturn } from "react-hook-form";
import { KTObject } from "@navikt/melosys-kodeverk";

import MKV from "../../melosyskodeverk";
import * as Nav from "../../navFrontend";
import * as KV from "../../kodeverk";
import * as Utils from "../../utils";

import { ReactHookFormControllerProps } from "./misc/reacthookProps";
import { getErrorMessage } from "./misc/mapFeilmelding";

import "../skjema/landvelger/landvelger.less";

const FINNER_IKKE_LANDET = "Finner ikke landet du har skrevet inn.";

interface LandVelgerProps {
  label?: ReactNode;
  landkoder?: KTObject[];
  onChange?: (landkode: string) => void;
  className?: string;
  disabled?: boolean;
}

const tilTekst = (landkode: string | undefined, landkoder: KTObject[]) => {
  const land = landkode ? KV.kodeTilObjekt(landkode, landkoder) : undefined;
  return land ? Utils.land.landTekstFormat(land) : "";
};

/** Søket treffer også på landkoden, slik at "Sverige (SE)" finner Sverige. */
const finnEttLand = (tekst: string, landkoder: KTObject[]) => {
  const treff = landkoder.filter((land) =>
    Utils.land.landTekstFormat(land).toLowerCase().includes(tekst.toLowerCase()),
  );
  return treff.length === 1 ? treff[0] : undefined;
};

function InnerLandVelger({
  field,
  formState,
  label,
  landkoder,
  onChange,
  className,
  disabled,
}: Required<Pick<LandVelgerProps, "landkoder">> &
  Omit<LandVelgerProps, "landkoder"> & {
    field: ControllerRenderProps<FieldValues, string>;
    formState: UseFormStateReturn<FieldValues>;
  }) {
  // Teksten saksbehandler skriver, til den er bekreftet. Ellers vises landet i skjemaverdien.
  const [redigertTekst, setRedigertTekst] = useState<string | null>(null);
  const [feil, setFeil] = useState<string>();
  const dataListID = useId();
  const tekst = redigertTekst ?? tilTekst(field.value, landkoder);

  const velgLand = (landkode: string) => {
    setFeil(undefined);
    field.onChange(landkode);
    if (onChange) onChange(landkode);
  };

  const bekreft = () => {
    field.onBlur();
    if (!tekst) {
      setRedigertTekst(null);
      velgLand("");
      return;
    }
    const land = finnEttLand(tekst, landkoder);
    if (land) {
      setRedigertTekst(null);
      if (land.kode !== field.value) velgLand(land.kode);
    } else {
      // Nullstill verdien, slik at skjemaet ikke sender et annet land enn det som vises
      if (field.value) velgLand("");
      setFeil(FINNER_IKKE_LANDET);
    }
  };

  const vedEndring = (nyTekst: string) => {
    const land = finnEttLand(nyTekst, landkoder);
    if (land && nyTekst === Utils.land.landTekstFormat(land)) {
      setRedigertTekst(null);
      if (land.kode !== field.value) velgLand(land.kode);
    } else {
      setRedigertTekst(nyTekst);
    }
  };

  const vedTastNed = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      bekreft();
    }
  };

  const skjemaFeil = getErrorMessage(field, formState);

  return (
    <div className={className}>
      <Nav.TextField
        name={field.name}
        list={dataListID}
        label={label}
        error={skjemaFeil || feil ? [skjemaFeil, feil].filter(Boolean).join(" ") : undefined}
        className="landliste__linje__input"
        value={tekst}
        onBlur={bekreft}
        onFocus={(event) => event.target.select()}
        onChange={(event) => vedEndring(event.target.value)}
        onKeyDown={vedTastNed}
        disabled={disabled}
      />
      <div className="landliste__dataliste">
        <datalist id={dataListID}>
          {landkoder.map((land) => (
            <option key={land.kode} value={Utils.land.landTekstFormat(land)}>
              {Utils.land.landTekstFormat(land)}
            </option>
          ))}
        </datalist>
      </div>
    </div>
  );
}

/** Velger ett land. Landet settes når teksten treffer nøyaktig ett land, ved Enter eller når feltet forlates. */
function LandVelger<TFieldValues extends FieldValues = FieldValues>({
  name,
  control,
  landkoder = MKV.KTObjects.landkoder,
  ...rest
}: LandVelgerProps & ReactHookFormControllerProps<TFieldValues>) {
  return (
    <Controller<TFieldValues>
      name={name}
      control={control}
      render={({ field, formState }) => (
        <InnerLandVelger
          {...rest}
          landkoder={landkoder}
          field={field as unknown as ControllerRenderProps<FieldValues, string>}
          formState={formState as UseFormStateReturn<FieldValues>}
        />
      )}
    />
  );
}

export default LandVelger;
