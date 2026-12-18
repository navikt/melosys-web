/**
 * @deprecated Denne skal ikke brukes lenger, filene fjernes sammen med Toggle
 *
 * Vises bare i innsyn for behandlinger avsluttet før FLYT_PRODUKSJON_DATO_EØS_11_3_B, og er derfor ren visning.
 */

import { useSelector } from "react-redux";
import { KTObject } from "@navikt/melosys-kodeverk";

import MKV, { MKVUtils } from "../../../../melosyskodeverk";

import * as Nav from "../../../../navFrontend";
import * as Utils from "../../../../utils";
import * as KV from "../../../../kodeverk";
import * as Mui from "../../../../felleskomponenter/ui";
import LandVelger from "../../../../felleskomponenter/landVelger";

import { behandlingerSelectors } from "../../../../ducks/behandlinger";
import { behandlingsresultatSelectors } from "../../../../ducks/behandlingsresultat";
import { lovvalgsperioderSelectors } from "../../../../ducks/lovvalgsperioder";
import { mottatteOpplysningerSelectors } from "../../../../ducks/mottatteOpplysninger";
import { avklartefaktaSelectors } from "../../../../ducks/avklartefakta";
import { landkoderSelectors } from "../../../../ducks/landkoder";

import "./vurderingArbeidTjenestepersonEllerFlyVedtak.less";

const valgbareLovvalgsbestemmelser = [
  ...MKV.KTObjects.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.filter(
    ({ kode }: KTObject) => kode === MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART11_3B,
  ),
  ...MKV.KTObjects.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.filter(
    ({ kode }: KTObject) => kode === MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5,
  ),
];

interface VurderingArbeidTjenestepersonEllerFlyVedtakProps {
  lovvalgsbestemmelseSomSkalVises?: string;
  informertMyndighetFakta?: { subjektID?: string };
}

function VurderingArbeidTjenestepersonEllerFlyVedtak({
  lovvalgsbestemmelseSomSkalVises = "",
  informertMyndighetFakta = {},
}: VurderingArbeidTjenestepersonEllerFlyVedtakProps) {
  const behandlingstype = useSelector(behandlingerSelectors.BehandlingstypeKodeSelector);
  const behandlingstema = useSelector(behandlingerSelectors.BehandlingstemaKodeSelector);
  const soknadsperiode = useSelector(mottatteOpplysningerSelectors.PeriodeSelector);
  const lovvalgsperiodeFom = useSelector(lovvalgsperioderSelectors.FomDatoSelector);
  const lovvalgsperiodeTom = useSelector(lovvalgsperioderSelectors.TomDatoSelector);
  const vedtakstypebegrunnelse = useSelector(behandlingsresultatSelectors.BegrunnelseKoderSelector)[0];
  const vedtaksbrevFritekst = useSelector(behandlingsresultatSelectors.BegrunnelseFritekstSelector);
  const arbeidsland = useSelector(avklartefaktaSelectors.ArbeidslandKTSelector);
  const land = useSelector(landkoderSelectors.LandkoderFraSakstypeSelector);

  const erNyVurdering = behandlingstype === MKV.Koder.behandlinger.behandlingstyper.NY_VURDERING;
  const erArt11_5 =
    lovvalgsbestemmelseSomSkalVises ===
    MKV.Koder.lovvalgsbestemmelser.tilleggsbestemmelser_883_2004.FO_883_2004_ART11_5;
  const mottakerLand = informertMyndighetFakta.subjektID;
  const forkortLovvalgsperiode = Utils.dato.datoDiffPure(soknadsperiode.tom, lovvalgsperiodeTom, "days") !== 0;
  const harFlereSoknadslandEnnTillatt = MKVUtils.harFlereArbeidslandEnnTillattIVedtak(
    arbeidsland.length,
    behandlingstema,
    lovvalgsbestemmelseSomSkalVises,
  );

  const lovvalgsbestemmelseTerm = KV.kodeTilTerm(lovvalgsbestemmelseSomSkalVises, MKV.Kodekombinasjoner.alleLovvalg);

  return (
    <div className="vurderingArbeidTjenestepersonEllerFlyVedtak">
      <Nav.Heading level="1" className="stegvelgertittel">
        {`Omfattet av norsk lovgivning etter ${lovvalgsbestemmelseTerm || "..."}`}
      </Nav.Heading>
      <Nav.Row className="velgLovvalgsbestemmelse">
        <Nav.Column xs="7">
          <Nav.Select label="Velg en lovvalgsbestemmelse" value={lovvalgsbestemmelseSomSkalVises} disabled>
            <option value="">Velg...</option>
            {valgbareLovvalgsbestemmelser.map((bestemmelse) => (
              <option key={bestemmelse.kode} value={bestemmelse.kode}>
                {bestemmelse.term}
              </option>
            ))}
          </Nav.Select>
        </Nav.Column>
      </Nav.Row>
      <div className="periodeForkorter">
        <Nav.Checkbox checked={forkortLovvalgsperiode} disabled readOnly>
          Lovvalget innvilges for en kortere periode
        </Nav.Checkbox>
        {forkortLovvalgsperiode && (
          <Nav.Row>
            <Nav.Column xs="3">
              <Nav.TextField
                label="Startdato"
                value={Utils.dato.formatterDatoTilNorsk(lovvalgsperiodeFom)}
                disabled
                readOnly
              />
            </Nav.Column>
            <Nav.Column xs="3">
              <Nav.TextField
                label="Sluttdato"
                value={Utils.dato.formatterDatoTilNorsk(lovvalgsperiodeTom)}
                disabled
                readOnly
              />
            </Nav.Column>
          </Nav.Row>
        )}
      </div>
      {erNyVurdering && (
        <Nav.Row>
          <Nav.Column xs="7">
            <Nav.Select
              label="Oppgi grunn for nytt vedtak (Obligatorisk)"
              value={vedtakstypebegrunnelse ?? ""}
              disabled
            >
              <option value="">Velg...</option>
              {MKV.KTObjects.begrunnelser.nyvurderingbakgrunner.map(({ kode, term }: KTObject) => (
                <option key={kode} value={kode}>
                  {term}
                </option>
              ))}
            </Nav.Select>
          </Nav.Column>
        </Nav.Row>
      )}
      <Nav.Row className="fritekst">
        <Nav.Column xs="8">
          <Nav.Textarea label="Fritekst til begrunnelse" value={vedtaksbrevFritekst ?? ""} readOnly />
        </Nav.Column>
      </Nav.Row>
      {erArt11_5 && (
        <Nav.Row>
          <Nav.Column xs="6">
            <Nav.RadioGroup legend="Skal utenlandsk trygdemyndighet informeres?" value={!!mottakerLand} readOnly>
              <Nav.Radio value>Ja</Nav.Radio>
              <Nav.Radio value={false}>Nei</Nav.Radio>
            </Nav.RadioGroup>
          </Nav.Column>
        </Nav.Row>
      )}
      {erArt11_5 && mottakerLand && (
        <Nav.Row>
          <Nav.Column xs="6">
            <LandVelger
              label="Hvilket land skal informeres?"
              land={land}
              visLandkode
              value={mottakerLand}
              onChange={() => {}}
              disabled
            />
          </Nav.Column>
        </Nav.Row>
      )}

      {harFlereSoknadslandEnnTillatt && (
        <Nav.Alert variant="error">Det er kun tillatt med ett arbeidsland i vedtaket.</Nav.Alert>
      )}
      <Mui.StegKnapper
        bekreftKnappProps={{ disabled: true }}
        bekreftTekst="Fatt vedtak"
        tilbakeKnappProps={{ disabled: true }}
      />
    </div>
  );
}

export default VurderingArbeidTjenestepersonEllerFlyVedtak;
