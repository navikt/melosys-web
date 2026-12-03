import { object, string, bool, lazy } from "yup";

import MKV from "../../../../melosyskodeverk";
import {
  DU_KAN_IKKE_SKRIVE_MER_ENN_500_TEGN,
  DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN,
} from "../../../../kodeverk/feilmeldinger";

const OPPGI_BEGRUNNELSE = { melding: "Oppgi begrunnelse" };
const MOTTAKERINSTITUSJON_KREVES = { melding: "Mottakerinstitusjon kreves" };
const VELG_OM_UTENLANDSK_TRYGDEMYNDIGHET_SKAL_INFORMERES = {
  melding: "Velg om utenlandsk trygdemyndighet skal informeres",
};
const VELG_LAND = { melding: "Velg land" };

const arbeid_tjenesteperson_eller_fly_vedtak = object().shape({
  vedtakstypebegrunnelse: string()
    .nullable()
    .when("$behandlingstype", {
      is: (behandlingstype) => behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
      then: (schema) => schema.required(OPPGI_BEGRUNNELSE),
    }),
  // Én institusjon per landkode ved art. 11.3 b, f.eks. { SE: { id, kreverMottakerinstitusjon } }
  mottakerinstitusjoner: lazy((perLand) =>
    object(
      Object.fromEntries(
        Object.keys(perLand ?? {}).map((landkode) => [
          landkode,
          object({
            kreverMottakerinstitusjon: bool(),
            id: string().when("kreverMottakerinstitusjon", {
              is: true,
              then: (schema) => schema.required(MOTTAKERINSTITUSJON_KREVES),
            }),
          }),
        ]),
      ),
    ),
  ),
  vedtaksbrevFritekst: string().max(4000, DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN).nullable(),
  fritekstSed: string().max(500, DU_KAN_IKKE_SKRIVE_MER_ENN_500_TEGN).nullable(),
  kreverMottakerinstitusjon: bool(),
  mottakerinstitusjon: string().when("kreverMottakerinstitusjon", {
    is: true,
    then: (schema) => schema.required(MOTTAKERINSTITUSJON_KREVES),
  }),
  informerUtenlandskTrygdemyndighet: bool()
    .nullable()
    .when("$erArt11_5", {
      is: true,
      then: (schema) => schema.required(VELG_OM_UTENLANDSK_TRYGDEMYNDIGHET_SKAL_INFORMERES),
    }),
  mottakerLand: string()
    .nullable()
    .when(["$erArt11_5", "informerUtenlandskTrygdemyndighet"], {
      is: (erArt11_5, informer) => erArt11_5 && informer === true,
      then: (schema) => schema.required(VELG_LAND),
    }),
});

export default arbeid_tjenesteperson_eller_fly_vedtak;
