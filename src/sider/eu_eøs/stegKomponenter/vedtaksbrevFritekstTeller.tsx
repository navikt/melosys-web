import * as Nav from "../../../navFrontend";
import { antallBytes } from "../../../utils/streng";
import { VEDTAKSBREV_FRITEKST_MAKS_BYTES } from "./vedtaksbrevFritekstSchema";
import "./vedtaksbrevFritekstTeller.less";

export function VedtaksbrevFritekstTeller({ verdi }: { verdi?: string | null }) {
  const differanse = VEDTAKSBREV_FRITEKST_MAKS_BYTES - antallBytes(verdi);
  const erOver = differanse < 0;

  return (
    <Nav.BodyLong size="small" className={`fritekst_teller${erOver ? " fritekst_teller--error" : ""}`}>
      {erOver ? `${Math.abs(differanse)} tegn for mye` : `${differanse} tegn igjen`}
    </Nav.BodyLong>
  );
}
