import { bool, object, string } from "yup";

import * as MKV from "@navikt/melosys-kodeverk";
import {
  DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN,
  DU_KAN_IKKE_SKRIVE_MER_ENN_462_TEGN,
  DU_KAN_IKKE_SKRIVE_MER_ENN_500_TEGN,
} from "../../../../kodeverk/feilmeldinger";
import { MKVUtils } from "../../../../melosyskodeverk";
import { antallBytes } from "../../../../utils/streng";

const VELG_EN_VEDTAKSTYPE = { melding: "Velg en vedtakstype" };
const OPPGI_BEGRUNNELSE = { melding: "Oppgi begrunnelse" };
const MOTTAKERINSTITUSJON_KREVES = { melding: "Mottakerinstitusjon kreves" };

export const VEDTAKSBREV_FRITEKST_MAKS_BYTES = 4000;

const vedtak = object().shape({
  vedtakstype: string()
    .nullable()
    .when("$behandlingstype", {
      is: (behandlingstype) => behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
      then: (schema) => schema.required(VELG_EN_VEDTAKSTYPE),
    }),
  vedtakstypebegrunnelse: string()
    .nullable()
    .when("$behandlingstype", {
      is: (behandlingstype) => behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
      then: (schema) => schema.required(OPPGI_BEGRUNNELSE),
    }),
  kreverMottakerinstitusjon: bool().required(),
  mottakerinstitusjon: string().when("kreverMottakerinstitusjon", {
    is: true,
    then: (schema) => schema.required(MOTTAKERINSTITUSJON_KREVES),
  }),
  vedtaksbrevFritekst: string()
    .nullable()
    .test(
      "maks-bytes",
      DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN,
      (verdi) => antallBytes(verdi) <= VEDTAKSBREV_FRITEKST_MAKS_BYTES,
    ),
  fritekstSed: string().when("$bestemmelse", {
    is: (bestemmelseVal) => MKVUtils.erStorbritanniaKonvBestemmelse(bestemmelseVal),
    then: (schema) => schema.nullable().max(462, DU_KAN_IKKE_SKRIVE_MER_ENN_462_TEGN),
    otherwise: (schema) => schema.nullable().max(500, DU_KAN_IKKE_SKRIVE_MER_ENN_500_TEGN),
  }),
});

export default vedtak;
