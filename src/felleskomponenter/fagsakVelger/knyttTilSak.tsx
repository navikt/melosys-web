import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { KTObject } from "@navikt/melosys-kodeverk";

import * as Forms from "../forms";
import * as Nav from "../../navFrontend";
import MKV from "../../melosyskodeverk/index.js";
import { harFlerePågåendeBehandlinger } from "../../melosyskodeverk/utils";
import { journalforingOperations, journalforingTypes } from "../../ducks/journalforing";

import "./knyttTilSak.less";

type Sak = journalforingTypes.Sak;

interface KnyttTilSakState {
  muligeBehandlingstemaer: KTObject[];
  muligeBehandlingstyper: KTObject[];
  harBehandlingMedTrygdeavgift: boolean;
  sisteBehandlingErInaktiv: boolean;
  sakKanIkkeViderebehandles: boolean;
  sisteBehandlingErPågåendeArtikkel16Sak: boolean;
  sisteBehandlingKanOpprettesAndregangsbehandlingPå: boolean;
  isLoading: boolean;
}

interface KnyttTilSakProps {
  sak: Sak;
  erJournalføring?: boolean;
}

const VURDER_DOKUMENT = 'Oppdater behandlingsstatus til "Vurder dokument"';

/** Må brukes inne i en FormProvider. */
function KnyttTilSak({ sak, erJournalføring = false }: KnyttTilSakProps) {
  const { setValue } = useFormContext();
  const [hovedpart, opprettBehandling, behandlingstema, behandlingstype] = useWatch({
    name: ["hovedpart", "opprettBehandling", "behandlingstema", "behandlingstype"],
  });
  const { behandlingOversikter, sakstype } = sak;
  // Første behandling (eldste) skal være førende for behandlingstema ved årsavregning
  const førsteBehandling = behandlingOversikter[behandlingOversikter.length - 1];
  const erAndregangsbehandling = (behandlingOversikter?.length ?? 0) > 0;

  const [state, setState] = useState<KnyttTilSakState>({
    muligeBehandlingstemaer: [],
    muligeBehandlingstyper: [],
    harBehandlingMedTrygdeavgift: false,
    sisteBehandlingErInaktiv: false,
    sakKanIkkeViderebehandles: false,
    sisteBehandlingErPågåendeArtikkel16Sak: false,
    sisteBehandlingKanOpprettesAndregangsbehandlingPå: false,
    isLoading: true,
  });

  const kunÅrsavregningTilgjengelig =
    state.muligeBehandlingstyper.length === 1 &&
    state.muligeBehandlingstyper[0]?.kode === MKV.Koder.behandlinger.behandlingstyper.ÅRSAVREGNING;
  const erÅrsavregning =
    behandlingstype === MKV.Koder.behandlinger.behandlingstyper.ÅRSAVREGNING || kunÅrsavregningTilgjengelig;
  // Behandlingstema skal låses ved årsavregning på sak med eksisterende behandlinger
  const erAndregangsÅrsavregning = erAndregangsbehandling && erÅrsavregning;
  const låsBehandlingstema = state.harBehandlingMedTrygdeavgift || erAndregangsÅrsavregning;

  useEffect(() => {
    let isMounted = true;
    setState((prev) => ({ ...prev, isLoading: true }));

    journalforingOperations
      .hentKnyttTilSakData(sak, erJournalføring, hovedpart)
      .then(({ verdier, ...result }) => {
        if (!isMounted) return;
        Object.entries(verdier).forEach(([felt, verdi]) => setValue(felt, verdi));
        setState({
          muligeBehandlingstemaer: result.muligeBehandlingstemaer || [],
          muligeBehandlingstyper: result.muligeBehandlingstyper || [],
          harBehandlingMedTrygdeavgift: result.harBehandlingMedTrygdeavgift || false,
          sisteBehandlingErInaktiv: result.sisteBehandlingErInaktiv || false,
          sakKanIkkeViderebehandles: result.sakKanIkkeViderebehandles || false,
          sisteBehandlingErPågåendeArtikkel16Sak: result.sisteBehandlingErPågåendeArtikkel16Sak || false,
          sisteBehandlingKanOpprettesAndregangsbehandlingPå:
            result.sisteBehandlingKanOpprettesAndregangsbehandlingPå || false,
          isLoading: false,
        });
      })
      .catch((error) => {
        if (!isMounted) return;
        // eslint-disable-next-line no-console
        console.error("Feil ved lasting av saksdata:", error);
        setState((prev) => ({ ...prev, isLoading: false }));
      });

    return () => {
      isMounted = false;
    };
  }, [sak.saksnummer, hovedpart]);

  useEffect(() => {
    // Ved årsavregning på andregangsbehandling: Tving arv av behandlingstema fra første behandling
    if (opprettBehandling && erAndregangsÅrsavregning && førsteBehandling?.behandlingstema?.kode) {
      if (behandlingstema !== førsteBehandling.behandlingstema.kode) {
        setValue("behandlingstema", førsteBehandling.behandlingstema.kode);
      }
    }
  }, [opprettBehandling, erAndregangsÅrsavregning]);

  if (state.isLoading) {
    return (
      <div className="knyttTilSak__behandlingspanel">
        <Nav.Loader size="large" title="Laster saksdata..." />
      </div>
    );
  }

  if (state.sakKanIkkeViderebehandles) {
    return (
      <div className="knyttTilSak__behandlingspanel">
        {erJournalføring ? (
          <Nav.Alert variant="info" className="feilmelding_innrykk">
            Du kan ikke opprette en ny behandling på eksisterende sak som er
            opphørt/henlagt/bortfalt/annullert/videresendt i Melosys, men du kan knytte dokumentet til den avsluttede
            behandlingen
          </Nav.Alert>
        ) : (
          <Nav.Alert variant="warning" className="feilmelding_innrykk">
            Du kan ikke opprette en ny behandling på eksisterende sak som er
            opphørt/henlagt/bortfalt/annullert/videresendt i Melosys
          </Nav.Alert>
        )}
      </div>
    );
  }

  if (state.sisteBehandlingKanOpprettesAndregangsbehandlingPå) {
    return (
      <div className="knyttTilSak__panelramme">
        {state.sisteBehandlingErPågåendeArtikkel16Sak && (
          <Nav.Alert variant="warning" className="anmodningSvarSendt">
            Hvis du har mottatt svar på anmodning om unntak skal du <b>ikke</b> opprette en ny behandling.
          </Nav.Alert>
        )}
        {state.sisteBehandlingErInaktiv && (
          <Nav.Alert variant="info" className="tidligereBehandlingAvsluttet">
            Tidligere behandling er avsluttet.
          </Nav.Alert>
        )}
        {erJournalføring && (
          <div className="panelElement">
            <Nav.Heading size="xsmall" className="overskrift">
              Velg hva du vil gjøre med dokumentet
            </Nav.Heading>
            <Forms.RadioGroup legend="" name="opprettBehandling" shouldUnregister>
              <Nav.Radio value>Opprett ny behandling</Nav.Radio>
              <Nav.Radio value={false}>Uten å opprette behandling</Nav.Radio>
            </Forms.RadioGroup>
          </div>
        )}
        {opprettBehandling && (
          <div className="panelElement">
            <Nav.Heading size="xsmall" className="overskrift">
              Velg tema og type for ny behandling
            </Nav.Heading>
            <Forms.Select
              name="behandlingstema"
              shouldUnregister
              label="Behandlingstema"
              readOnly={låsBehandlingstema}
              className={låsBehandlingstema ? "select__slim" : undefined}
            >
              {state.muligeBehandlingstemaer.map((elem) => (
                <option key={elem.kode} value={elem.kode} label={elem.term ?? undefined} />
              ))}
            </Forms.Select>
            {låsBehandlingstema && (
              <Nav.Detail className="behandlingstema__label">
                Du kan ikke endre behandlingstema når saken har en tilknyttet fakturaserie eller en eksisterende
                behandling.
              </Nav.Detail>
            )}
            <Forms.RadioGroup legend="Behandlingstype" name="behandlingstype" shouldUnregister>
              {state.muligeBehandlingstyper.map((elem) => (
                <Nav.Radio key={elem.kode} value={elem.kode}>
                  {elem.term}
                </Nav.Radio>
              ))}
            </Forms.RadioGroup>
          </div>
        )}
        {opprettBehandling === false && state.sisteBehandlingErPågåendeArtikkel16Sak && (
          <div className="panelElement vurderDokument">
            <Forms.Checkbox name="vurderDokument" label={VURDER_DOKUMENT} shouldUnregister />
          </div>
        )}
      </div>
    );
  }

  if (erJournalføring) {
    if (harFlerePågåendeBehandlinger(behandlingOversikter.map((b) => b.behandlingsstatus.kode))) return null;
    return (
      <div className="knyttTilSak__behandlingspanel">
        <Forms.Checkbox name="vurderDokument" label={VURDER_DOKUMENT} shouldUnregister />
      </div>
    );
  }

  if (sakstype.kode === MKV.Koder.sakstyper.FTRL) return null;

  return (
    <div className="knyttTilSak__behandlingspanel">
      <Nav.Alert variant="warning" className="feilmelding_innrykk">
        Du kan ikke opprette en ny behandling på eksisterende sak med en aktiv/pågående behandling
      </Nav.Alert>
    </div>
  );
}

export default KnyttTilSak;
