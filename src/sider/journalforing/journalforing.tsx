import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FieldValues } from "react-hook-form";

import * as Utils from "../../utils";
import * as Nav from "../../navFrontend";
import * as Api from "../../services/api";
import { useRuteParams } from "../../navigering";
import { useDispatch } from "../../hooks";

import Sticky from "../../felleskomponenter/sticky";
import PDFDokument from "./komponenter/pdfdokument";
import JournalforingSED from "./komponenter/journalforingsed";
import JournalforingForm from "./komponenter/journalforingform/journalforingform";
import FeilmeldingDialog from "./komponenter/feilmeldingDialog";
import { Journalpost, lagJournalforing } from "./journalforingPayload";

import { oppgaverOperations } from "../../ducks/oppgaver";
import { landkoderOperations } from "../../ducks/landkoder";
import { journalforingOperations, journalforingSelectors } from "../../ducks/journalforing";

import "./journalforing.less";

interface Feilmelding {
  tittel: string;
  innhold: string;
}

const tilFeilmeldinger = (error: { status?: number; body?: { message: string } }): Feilmelding[] => {
  if (error.status && error.status >= 500) {
    return [
      {
        tittel: "Teknisk feil",
        innhold: "Det oppsto en teknisk feil. Ta kontakt med brukerstøtte dersom problemet oppstår gjentatte ganger.",
      },
    ];
  }
  if (error.status && error.status >= 400) {
    return [{ tittel: "Feil", innhold: error.body?.message ?? "" }];
  }
  return [];
};

interface JournalforingProps {
  tilForsiden: () => void;
}

function Journalforing({ tilForsiden }: JournalforingProps) {
  const { journalpostID, oppgaveID } = useRuteParams<{ journalpostID: string; oppgaveID: string }>();
  const dispatch = useDispatch();
  const journalpost: Journalpost = useSelector(journalforingSelectors.JournalforingAlle);
  const [valgtDokumentID, setValgtDokumentID] = useState<string>();
  const [feilmeldinger, setFeilmeldinger] = useState<Feilmelding[] | null>(null);

  useEffect(() => {
    dispatch(journalforingOperations.hent(journalpostID));
    dispatch(landkoderOperations.hentLandkoder());
    return () => {
      dispatch(journalforingOperations.resetJournalforing());
    };
  }, []);

  const send = async (sendTilBackend: () => Promise<unknown>) => {
    try {
      await sendTilBackend();
      tilForsiden();
      return true;
    } catch (error) {
      setFeilmeldinger(tilFeilmeldinger(error as { status?: number; body?: { message: string } }));
      return false;
    }
  };

  const journalførNormal = async (verdier: FieldValues) => {
    const { send: endepunkt, data } = lagJournalforing(verdier, journalpost, { journalpostID, oppgaveID });
    if (await send(() => endepunkt(data))) {
      // Oppgaveoversikten på forsiden oppdateres når journalføringen forhåpentligvis er ferdigstilt.
      const refreshOversiktDelayMillis = 2500;
      setTimeout(() => dispatch(oppgaverOperations.oversikt()), refreshOversiktDelayMillis);
      setTimeout(() => dispatch(oppgaverOperations.oversikt()), refreshOversiktDelayMillis * 2);
    }
  };

  const journalførSed = async (verdier: FieldValues) => {
    await send(() => Api.Journalforing.sed({ brukerID: verdier.brukerID, journalpostID, oppgaveID }));
  };

  const { vedlegg = [], hoveddokument, behandlingsInformasjon } = journalpost;
  const hoveddokumentID = hoveddokument?.dokumentID;
  const visDokumentID = valgtDokumentID ?? hoveddokumentID;

  return (
    <>
      <div className="journalforing">
        <Nav.Container fluid>
          <Nav.Row>
            <Nav.Column xs="6" lg="5">
              <Sticky>
                <div className="panel journalforing__skjema">
                  <div className="journalforing__skjema__scroll">
                    {Utils._isObject(behandlingsInformasjon) && (
                      <JournalforingSED
                        journalpost={journalpost}
                        journalfør={journalførSed}
                        avbrytJournalforing={tilForsiden}
                      />
                    )}
                    {behandlingsInformasjon === null && (
                      <JournalforingForm
                        journalpost={journalpost}
                        journalfør={journalførNormal}
                        avbrytJournalforing={tilForsiden}
                      />
                    )}
                  </div>
                </div>
              </Sticky>
            </Nav.Column>
            <Nav.Column xs="6" lg="7" className="journalforing__dokument">
              {vedlegg.length > 0 && (
                <div className="panel">
                  <Nav.Select
                    className="journalforing__vedlegg_velger"
                    name="journalforing_pdf_dokumenter"
                    label="Dokumentvisning"
                    defaultValue={hoveddokumentID}
                    onChange={(event) => setValgtDokumentID(event.target.value)}
                  >
                    <option value={hoveddokumentID}>{hoveddokument?.tittel ?? "Hoveddokument"}</option>
                    {vedlegg.map((dokument) => (
                      <option key={dokument.dokumentID} value={dokument.dokumentID}>
                        {dokument.tittel}
                      </option>
                    ))}
                  </Nav.Select>
                </div>
              )}
              {visDokumentID && (
                <div className="panel journalforing__dokument_visning">
                  <PDFDokument journalpostID={journalpostID} dokumentID={visDokumentID} />
                </div>
              )}
            </Nav.Column>
          </Nav.Row>
        </Nav.Container>
      </div>
      {feilmeldinger && <FeilmeldingDialog avbryt={() => setFeilmeldinger(null)} feilmeldinger={feilmeldinger} />}
    </>
  );
}

export default Journalforing;
