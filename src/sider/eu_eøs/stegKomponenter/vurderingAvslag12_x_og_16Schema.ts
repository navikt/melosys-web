import { object, string } from "yup";

import MKV from "../../../melosyskodeverk";
import { vedtaksbrevFritekstSchema } from "./vedtaksbrevFritekstSchema";

const OPPGI_BEGRUNNELSE = { melding: "Oppgi begrunnelse" };

const avslag_artikkel_12_og_16 = object().shape({
  vedtakstypebegrunnelse: string()
    .nullable()
    .when("$behandlingstype", {
      is: (behandlingstype: string) => behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING,
      then: (schema) => schema.required(OPPGI_BEGRUNNELSE),
    }),
  vedtaksbrevFritekst: vedtaksbrevFritekstSchema,
});

export default avslag_artikkel_12_og_16;
