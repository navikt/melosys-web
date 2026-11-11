import * as Nav from "../../../../navFrontend";
import * as Mui from "../../../../felleskomponenter/ui";

interface Props {
  aktivtSteg: boolean;
}

// Vises i innsyn for behandlinger avsluttet før trygdeavgift kunne fastsettes i Melosys for flyten.
export function TrygdeavgiftIkkeFastsatt({ aktivtSteg }: Props) {
  if (!aktivtSteg) return null;

  return (
    <div>
      <Nav.Heading level="1" className="stegvelgertittel">
        Trygdeavgift
      </Nav.Heading>
      <Nav.Alert variant="info" className="infomelding">
        Fastsetting av trygdeavgift var ikke mulig i Melosys på tidspunktet vedtak ble fattet, så derfor vises det ingen
        informasjon
      </Nav.Alert>
      <Mui.StegKnapper bekreftKnappProps={{ disabled: true }} tilbakeKnappProps={{ disabled: true }} />
    </div>
  );
}
