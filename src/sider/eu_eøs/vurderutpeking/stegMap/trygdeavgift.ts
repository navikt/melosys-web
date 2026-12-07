import { STEG } from "../../../../felleskomponenter/stegvelger";
import type { PropsLight } from "../../../../felleskomponenter/stegvelger/stegMotor/typer";
import EøsTrygdeavgift from "../../saksbehandling/stegMap/trygdeavgift";

/** Trygdeavgiftssteget i EØS-flyten, men går videre til vedtaket for godkjent utpeking av Norge. */
class Trygdeavgift extends EøsTrygdeavgift {
  constructor(propsLight: PropsLight, stegPosisjon: number) {
    super(propsLight, stegPosisjon);
    this.kriterier = (this.kriterier ?? []).map((kriterium) => ({
      ...kriterium,
      nesteSteg: STEG.GODKJENN_UTPEKING_NORGE,
    }));
  }
}

export default Trygdeavgift;
