import { Control, FieldValues, useController } from "react-hook-form";

import MKV from "../../melosyskodeverk";
import * as Api from "../../services/api";
import * as Nav from "../../navFrontend";
import { useAsyncCallbackState } from "../../hooks";
import Select from "./select";

interface Mottakerinstitusjon {
  id: string;
  navn: string;
}

interface FeltProps {
  control: Control<FieldValues>;
  redigerbart: boolean;
  label?: string;
  name?: string;
  /** Settes til true når landet har institusjoner, slik at skjemaet kan kreve at én velges */
  kreverFeltnavn?: string;
  /** Fjerner feltene fra skjemaet når velgeren forsvinner, f.eks. når landet ikke lenger krever SED */
  shouldUnregister?: boolean;
}

interface MottakerinstitusjonvelgerProps extends FeltProps {
  bucType: string;
  landkode: string;
}

/**
 * Henter institusjonene i `landkode` som kan motta SED, og viser en loader til svaret er kommet.
 * Feltene registreres først når lista er kjent, slik at startverdiene kan avledes fra den.
 */
function Mottakerinstitusjonvelger({ bucType, landkode, ...feltProps }: MottakerinstitusjonvelgerProps) {
  const hentes = !!landkode && landkode !== MKV.Koder.landkoder.NO;
  const [hentede] = useAsyncCallbackState<Mottakerinstitusjon[] | undefined>(
    async () => (hentes ? Api.Eessi.mottakerinstitusjoner.hent(bucType, [landkode]).catch(() => []) : []),
    undefined,
    [landkode, bucType],
  );

  const mottakerinstitusjoner = hentes ? hentede : [];
  if (!mottakerinstitusjoner) {
    return <Nav.Loader size="medium" title="Henter mottakerinstitusjoner" />;
  }
  return <MottakerinstitusjonFelt mottakerinstitusjoner={mottakerinstitusjoner} {...feltProps} />;
}

/**
 * Krever institusjon når lista ikke er tom, og velger automatisk når den bare har én.
 * Vises ikke når lista er tom eller steget ikke er redigerbart.
 */
function MottakerinstitusjonFelt({
  mottakerinstitusjoner,
  control,
  redigerbart,
  label = "Velg utenlandsk institusjon som skal motta SED",
  name = "mottakerinstitusjon",
  kreverFeltnavn = "kreverMottakerinstitusjon",
  shouldUnregister,
}: FeltProps & { mottakerinstitusjoner: Mottakerinstitusjon[] }) {
  useController({ name: kreverFeltnavn, control, shouldUnregister, defaultValue: mottakerinstitusjoner.length > 0 });
  useController({
    name,
    control,
    shouldUnregister,
    defaultValue: mottakerinstitusjoner.length === 1 ? mottakerinstitusjoner[0].id : "",
  });

  if (mottakerinstitusjoner.length === 0 || !redigerbart) {
    return null;
  }

  return (
    <Select name={name} control={control} label={label} emptyFieldDisabled={false}>
      {mottakerinstitusjoner.map(({ id, navn }) => (
        <option key={id} value={id}>
          {navn}
        </option>
      ))}
    </Select>
  );
}

export default Mottakerinstitusjonvelger;
