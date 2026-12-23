import { object, string } from "yup";
import * as KV from "../../../../../kodeverk";
import { vedtaksbrevFritekstSchema } from "../../../stegKomponenter/vedtaksbrevFritekstSchema";

const { MAA_FYLLES_UT } = KV.Feilmeldinger;

export const STANDARD_INNLEDNING = "STANDARD_INNLEDNING";
export const FRITEKST_INNLEDNING = "FRITEKST_INNLEDNING";

const vurdering_bekreftelse = object().shape({
  innledningValg: string().oneOf([STANDARD_INNLEDNING, FRITEKST_INNLEDNING]),
  innledningFritekst: string()
    .nullable()
    .when("innledningValg", {
      is: FRITEKST_INNLEDNING,
      then: () => vedtaksbrevFritekstSchema.erIkkeBlankHtml(MAA_FYLLES_UT).required(MAA_FYLLES_UT),
    }),
  trygdeavgiftFritekst: vedtaksbrevFritekstSchema,
});

export default vurdering_bekreftelse;
