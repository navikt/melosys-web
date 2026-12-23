import { object, string } from "yup";
import { MAA_FYLLES_UT } from "../../../../kodeverk/feilmeldinger";
import { vedtaksbrevFritekstSchema } from "../vedtaksbrevFritekstSchema";

const vurderingVedtak_11_3_og_13_3aSchema = object().shape({
  lovvalgsbestemmelse: string().when("$visPeriode", {
    is: false,
    otherwise: (schema) => schema.required(),
  }),
  innledningFritekst: vedtaksbrevFritekstSchema,
  begrunnelseFritekst: vedtaksbrevFritekstSchema,
  trygdeavgiftFritekst: vedtaksbrevFritekstSchema,
  fom: string().when("korterePeriodeChecked", {
    is: true,
    then: (schema) => schema.erInnenforSoknadsperioden().erGyldigDato().required(MAA_FYLLES_UT),
  }),
  tom: string().when("korterePeriodeChecked", {
    is: true,
    then: (schema) => schema.erInnenforSoknadsperioden().erEtterDatofelt("fom").erGyldigDato().required(MAA_FYLLES_UT),
  }),
});

export default vurderingVedtak_11_3_og_13_3aSchema;
