import { RootState } from "AppTypes";
import { ThunkDispatch } from "redux-thunk";
import { AnyAction } from "redux";
import { change, Field, WrappedFieldProps } from "redux-form";
import { connect, ConnectedProps } from "react-redux";
import { useFormContext, useWatch } from "react-hook-form";

import * as KV from "../../../../../kodeverk";
import * as Utils from "../../../../../utils";

import { formSelectors } from "../../../../../ducks/form";
import EditerbartElement, { Status } from "../../editerbartElement";
import RedigeringUtfort from "./redigeringUtfort";
import Redigerer from "./redigerer";
import IngenDataRender from "./ingenDataRender";
import { mottatteOpplysningerSelectors } from "../../../../../ducks/mottatteOpplysninger";

const mapStateToProps = (state: RootState) => ({
  mottatteOpplysningerFeilmeldinger: formSelectors.SoknadErrorsSelector(state),
  soknadsland: mottatteOpplysningerSelectors.SoknadslandkoderSelector(state),
});

const mapDispatchToProps = (dispatch: ThunkDispatch<RootState, unknown, AnyAction>) => ({
  initializeRepresentantIUtlandet: (value: KV.Form.RepresentantIUtlandet) =>
    dispatch(change(KV.Form.SOKNAD, "representantIUtlandet", value)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

type PropsFromRedux = ConnectedProps<typeof connector>;

type InnerRepresentantIUtlandetProps = WrappedFieldProps & PropsFromRedux & { redigerbart: boolean };

function InnerRepresentantIUtlandet(props: InnerRepresentantIUtlandetProps) {
  const {
    redigerbart,
    soknadsland,
    mottatteOpplysningerFeilmeldinger,
    initializeRepresentantIUtlandet,
    input: { value, onChange },
  } = props;

  if (value === undefined) return null;
  return (
    <Representant
      redigerbart={redigerbart}
      soknadsland={soknadsland}
      value={value}
      lagre={() => Utils._isEmpty(mottatteOpplysningerFeilmeldinger)}
      endre={(verdi) => (verdi ? initializeRepresentantIUtlandet(verdi) : onChange(null))}
    />
  );
}

export function RepresentantIUtlandetRHF({ redigerbart }: RepresentantIUtlandetWrapperProps) {
  const { setValue, trigger } = useFormContext();
  const value = useWatch({ name: "representantIUtlandet" });
  const soknadsland = useWatch({ name: "soknadsland.landkoder" });
  return (
    <Representant
      rhf
      redigerbart={redigerbart}
      soknadsland={soknadsland ?? []}
      value={value}
      lagre={() => trigger()}
      endre={(verdi) => setValue("representantIUtlandet", verdi, { shouldDirty: true, shouldValidate: true })}
    />
  );
}

function Representant({
  redigerbart,
  soknadsland,
  value,
  lagre,
  endre,
  rhf,
}: {
  redigerbart: boolean;
  soknadsland: string[];
  value: KV.Form.RepresentantIUtlandet | null;
  lagre: () => boolean | Promise<boolean>;
  endre: (verdi: KV.Form.RepresentantIUtlandet | null) => void;
  rhf?: boolean;
}) {
  const slettRepresentantIUtlandet = () => endre(null);

  const handleApneRedigering = async (apneRedigering: () => void) => {
    await endre({ representantNavn: "", adresselinjer: ["", "", ""] });
    apneRedigering();
  };

  return (
    <EditerbartElement
      tittel={`${KV.Menypunkter.Arbeidssteder.undertitler.representantIUtlandet}${
        value?.representantNavn ? `: ${value.representantNavn}` : ""
      }`}
      tittelUnderstrek
      redigerbart={redigerbart}
      onBinClick={slettRepresentantIUtlandet}
      onLagreClick={lagre}
      harData={typeof value?.representantNavn === "string"}
      redigererRender={() => <Redigerer redigerbart={redigerbart} rhf={rhf} />}
      redigeringUtfortRender={() => (
        <RedigeringUtfort adresselinjer={value?.adresselinjer ?? []} soknadsland={soknadsland} />
      )}
      ingenDataRender={(apneRedigering) => (
        <IngenDataRender
          redigerbart={redigerbart}
          onClick={() => handleApneRedigering(apneRedigering)}
          lenketekst="Legg til arbeidssted/representant"
        />
      )}
      symbolsynlighet={{ [Status.Redigerer]: { pencil: false, bin: true } }}
    />
  );
}

interface RepresentantIUtlandetWrapperProps {
  redigerbart: boolean;
}

function RepresentantIUtlandetWrapper({ ...rest }: RepresentantIUtlandetWrapperProps) {
  return <Field name="representantIUtlandet" component={InnerRepresentantIUtlandet} props={rest} />;
}

export default connector(RepresentantIUtlandetWrapper);
