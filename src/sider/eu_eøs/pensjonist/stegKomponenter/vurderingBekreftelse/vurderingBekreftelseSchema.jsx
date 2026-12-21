import { object, string } from "yup";
import * as KV from "../../../../../kodeverk";

const { DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN, MAA_FYLLES_UT } = KV.Feilmeldinger;

export const STANDARD_INNLEDNING = "STANDARD_INNLEDNING";
export const FRITEKST_INNLEDNING = "FRITEKST_INNLEDNING";

const vurdering_bekreftelse = object().shape({
  innledningValg: string().oneOf([STANDARD_INNLEDNING, FRITEKST_INNLEDNING]),
  innledningFritekst: string().when("innledningValg", {
    is: FRITEKST_INNLEDNING,
    then: (schema) =>
      schema.erIkkeBlankHtml(MAA_FYLLES_UT).required(MAA_FYLLES_UT).max(4000, DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN),
    otherwise: (schema) => schema.nullable(),
  }),
  begrunnelseFritekst: string().nullable().max(4000, DU_KAN_IKKE_SKRIVE_MER_ENN_4000_TEGN),
});

export default vurdering_bekreftelse;
