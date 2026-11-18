import moment from "moment";

import MKV from "../../melosyskodeverk";
import { FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND } from "../../utils/dato";

// Behandlinger avsluttet før prodsetting er fattet med perioden i vedtakssteget, og viser den der også i innsyn.
export const erAvsluttetFørForskuddsfaktureringAvtaleland = (
  redigerbart: boolean,
  oppsummering: { behandlingsstatus?: { kode: string }; endretDato?: string },
): boolean =>
  !redigerbart &&
  oppsummering.behandlingsstatus?.kode === MKV.Koder.behandlinger.behandlingsstatus.AVSLUTTET &&
  moment(oppsummering.endretDato).isBefore(FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND);
