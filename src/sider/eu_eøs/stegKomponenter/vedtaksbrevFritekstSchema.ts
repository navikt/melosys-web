import { string } from "yup";

import { DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN } from "../../../kodeverk/feilmeldinger";
import { antallBytes } from "../../../utils/streng";

export const VEDTAKSBREV_FRITEKST_MAKS_BYTES = 4000;

export const vedtaksbrevFritekstSchema = string()
  .nullable()
  .test(
    "maks-bytes",
    DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN,
    (verdi) => antallBytes(verdi) <= VEDTAKSBREV_FRITEKST_MAKS_BYTES,
  );
