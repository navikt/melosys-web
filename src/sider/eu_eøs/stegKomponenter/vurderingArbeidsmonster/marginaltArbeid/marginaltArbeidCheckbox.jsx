import { useEffect } from "react";
import { konverterAvklartfaktaTilStegData, lagAvklartfakta } from "../../../../../felleskomponenter/stegvelger/index";
import MKV from "../../../../../melosyskodeverk/index";
import { BOOLSK_STRING } from "../../../../../constants";
import PT from "prop-types";
import * as MPT from "../../../../../proptypes/index";
import * as Nav from "../../../../../navFrontend/index";

function MarginaltArbeidCheckbox(props) {
  const { arbeidsland, avklartMarginaltArbeidILand = undefined, oppdaterData } = props;

  useEffect(() => {
    if (avklartMarginaltArbeidILand) {
      oppdaterData(
        konverterAvklartfaktaTilStegData(MKV.Koder.avklartefaktatyper.MARGINALT_ARBEID, avklartMarginaltArbeidILand),
      );
    }
  }, []);

  const erMarginaltArbeidIArbeidsland =
    avklartMarginaltArbeidILand && avklartMarginaltArbeidILand.fakta.includes("TRUE");

  const oppdaterDataOnCheck = () => {
    const verdi = erMarginaltArbeidIArbeidsland ? BOOLSK_STRING.USANN : BOOLSK_STRING.SANN;
    oppdaterData(lagAvklartfakta(MKV.Koder.avklartefaktatyper.MARGINALT_ARBEID, arbeidsland.kode, verdi));
  };

  return (
    <Nav.Checkbox
      value={arbeidsland.kode}
      id={`marginaltArbeidslandListe.${arbeidsland.kode}`}
      key={`marginaltArbeidslandListe.${arbeidsland.kode}`}
      onChange={(changeEvent) => oppdaterDataOnCheck(changeEvent)}
    >
      {arbeidsland.term}
    </Nav.Checkbox>
  );
}

MarginaltArbeidCheckbox.propTypes = {
  oppdaterData: PT.func.isRequired,
  arbeidsland: MPT.Kodeverk.isRequired,
  avklartMarginaltArbeidILand: PT.object,
};

export default MarginaltArbeidCheckbox;
