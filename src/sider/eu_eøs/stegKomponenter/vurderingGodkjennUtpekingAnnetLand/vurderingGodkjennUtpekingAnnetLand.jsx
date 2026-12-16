import { useEffect, useState } from "react";
import PT from "prop-types";
import * as EKV from "eessi-kodeverk";
import { connect } from "react-redux";

import * as Nav from "../../../../navFrontend";
import * as Mui from "../../../../felleskomponenter/ui";
import * as Hooks from "../../../../hooks";
import * as Utils from "../../../../utils";

import Dokumentliste from "../../../../felleskomponenter/dokumentliste";

import { vurderUtpekingSelectors } from "../../../../ducks/vurderUtpeking";

import "./vurderingGodkjennUtpekingAnnetLand.less";
import * as Api from "../../../../services/api";

const fritekstMaxLength = 500;

export function VurderingGodkjennUtpekingAnnetLand({
  lagreOgGodkjennUnntaksperioder,
  redigerbart,
  overskrift,
  behandlingID,
  vurderUtpekingFormValues,
  tilbake,
}) {
  const [varsleUtland, setVarsleUtland] = useState(false);
  const [godkjenningPending, setGodkjenningPending] = useState(false);
  const [fritekst, setFritekst] = useState("");
  const [erBucAapen, setErBucAapen] = useState(true);

  const isMounted = Hooks.useIsMounted();

  useEffect(() => {
    Api.Kontroll.erBucAapen(behandlingID).then((res) => {
      setErBucAapen(res);
    });
  }, []);

  const sendA012CheckHandler = (event) => {
    setVarsleUtland(event.target.checked);
  };

  const hovedknappClickHandler = async () => {
    setGodkjenningPending(true);

    try {
      const { fom, tom } = vurderUtpekingFormValues;
      const endretPeriode =
        fom && tom
          ? {
              fom: Utils.dato.formatterDatoTilISO(fom),
              tom: Utils.dato.formatterDatoTilISO(tom),
            }
          : null;

      await lagreOgGodkjennUnntaksperioder({
        varsleUtland,
        fritekst,
        endretPeriode,
        lovvalgsbestemmelse: vurderUtpekingFormValues.lovvalgsbestemmelse,
      });
    } catch (e) {
      setGodkjenningPending(false);
    }

    // godkjenn-operation navigerer til forside, og komponenten kan derfor være unmountet.
    if (isMounted.current) {
      setGodkjenningPending(false);
    }
  };

  const dokumenter = [
    {
      sedType: EKV.Koder.sedtyper.A012,
      sedData: { fritekst },
    },
  ];
  const skjemaDisabled = !redigerbart || !erBucAapen;

  const stegErGyldig = redigerbart && fritekst.length <= fritekstMaxLength;

  return (
    <div className="vurderingGodkjennUtpeking">
      {!erBucAapen ? (
        <Nav.Alert className="buc__varsel" variant="warning">
          <strong>BUC er lukket</strong>
          <ul>
            <li>Det kan ikke sendes SED A012. Perioden blir likevel lagret i Melosys og overført til Medl.</li>
          </ul>
        </Nav.Alert>
      ) : null}
      <Nav.Heading level="1" className="stegvelgertittel">
        {overskrift}
      </Nav.Heading>
      {redigerbart && (
        <>
          <Nav.Row className="sendA012">
            <Nav.Column xs="12">
              <Nav.CheckboxGroup legend="" hideLegend readOnly={skjemaDisabled}>
                <Nav.Checkbox onChange={sendA012CheckHandler}>Send A012</Nav.Checkbox>
              </Nav.CheckboxGroup>
            </Nav.Column>
          </Nav.Row>
          <Nav.Row>
            <Nav.Textarea
              label="Ytterligere informasjon til SED (valgfri)"
              value={fritekst}
              onChange={(e) => setFritekst(e.target.value)}
              maxLength={500}
              readOnly={skjemaDisabled}
            />
          </Nav.Row>
          <Nav.Row>{erBucAapen && <Dokumentliste behandlingID={behandlingID} dokumenter={dokumenter} />}</Nav.Row>
        </>
      )}
      <Nav.Row>
        <Nav.Column xs="6" className="fane__fot">
          <Mui.StegKnapper
            bekreftKnappProps={{
              loading: godkjenningPending,
              disabled: !stegErGyldig,
              onClick: hovedknappClickHandler,
            }}
            bekreftTekst="Bekreft"
            tilbakeKnappProps={{
              onClick: tilbake,
              disabled: !redigerbart,
            }}
          />
        </Nav.Column>
      </Nav.Row>
    </div>
  );
}

const mapStateToProps = (state) => ({
  vurderUtpekingFormValues: vurderUtpekingSelectors.VerdierSelector(state),
});

VurderingGodkjennUtpekingAnnetLand.propTypes = {
  lagreOgGodkjennUnntaksperioder: PT.func.isRequired,
  tilbake: PT.func.isRequired,
  redigerbart: PT.bool.isRequired,
  overskrift: PT.string.isRequired,
  behandlingID: PT.number.isRequired,
  vurderUtpekingFormValues: PT.object.isRequired,
};

export default connect(mapStateToProps)(VurderingGodkjennUtpekingAnnetLand);
