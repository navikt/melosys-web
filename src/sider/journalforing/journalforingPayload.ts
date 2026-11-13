import { FieldValues } from "react-hook-form";

import MKV from "../../melosyskodeverk";
import * as KV from "../../kodeverk";
import * as Utils from "../../utils";
import * as Api from "../../services/api";
import { OPPRETT_NY_SAK } from "../../felleskomponenter/fagsakVelger/utils";

export interface Dokument {
  dokumentID: string;
  tittel?: string;
  logiskeVedlegg?: string[];
}

export interface Journalpost {
  brukerID?: string | null;
  virksomhetOrgnr?: string | null;
  avsenderID?: string | null;
  avsenderNavn?: string | null;
  avsenderType?: string | null;
  erHovedpartAvsender?: boolean;
  mottattDato?: string;
  hoveddokument?: Dokument;
  vedlegg?: Dokument[];
  behandlingsInformasjon?: { sakstype: { term: string }; behandlingstema: { term: string } } | null;
  mottaksKanalErEessi?: boolean;
  mottaksKanalErElektronisk?: boolean;
}

const { BRUKER, VIRKSOMHET } = MKV.Koder.aktoersroller;

export const lagStartverdier = (journalpost: Journalpost): FieldValues => ({
  hovedpart: journalpost.virksomhetOrgnr ? VIRKSOMHET : BRUKER,
  brukerID: journalpost.brukerID ?? null,
  brukerNavn: null,
  virksomhetOrgnr: journalpost.virksomhetOrgnr ?? null,
  virksomhetNavn: null,
  avsenderType: journalpost.avsenderType ?? null,
  avsenderID: journalpost.avsenderID ?? null,
  avsenderNavn: journalpost.avsenderNavn ?? null,
  utenlandskTrygdemyndighetLandkode: null,
  mottattDato: Utils.dato.formatterDatoTilNorsk(journalpost.mottattDato),
  hoveddokument: {
    tittel: journalpost.hoveddokument?.tittel || "Uten tittel",
    logiskeVedlegg: journalpost.hoveddokument?.logiskeVedlegg ?? [],
  },
  vedlegg: (journalpost.vedlegg ?? []).map((dokument) => dokument.tittel),
  saksnummer: "",
  sakstype: null,
  sakstema: null,
  behandlingstema: null,
  behandlingstype: null,
  periodeFraOgMed: null,
  periodeTilOgMed: null,
  soknadsland: [],
  soknadslandFlereLandUkjentHvilke: false,
  skalTilordnes: false,
  forvaltningsmeldingMottaker: null,
});

const mapAvsenderType = (avsenderType: string, avsenderID: string) => {
  if (avsenderType === KV.AvsenderTyper.FRITEKST) return null;
  if (avsenderType === KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET) {
    if (Utils.organisasjon.erOrgnrGyldig(avsenderID)) return MKV.Koder.avsendertyper.ORGANISASJON;
    if (Utils.person.erGyldigFnrEllerDnr(avsenderID)) return MKV.Koder.avsendertyper.PERSON;
  }
  return avsenderType;
};

interface Ider {
  journalpostID: string;
  oppgaveID: string;
}

/** Velger endepunkt ut fra valgt sak og bygger opp det som skal sendes til backend. */
export const lagJournalforing = (
  verdier: FieldValues,
  journalpost: Journalpost,
  { journalpostID, oppgaveID }: Ider,
) => {
  const felles = {
    brukerID: verdier.brukerID,
    virksomhetOrgnr: verdier.virksomhetOrgnr,
    hoveddokument: {
      dokumentID: journalpost.hoveddokument?.dokumentID,
      tittel: verdier.hoveddokument.tittel,
      logiskeVedlegg: verdier.hoveddokument.logiskeVedlegg.filter(Boolean),
    },
    journalpostID,
    oppgaveID,
    vedlegg: (journalpost.vedlegg ?? []).map(({ dokumentID, logiskeVedlegg }, index) => ({
      dokumentID,
      tittel: verdier.vedlegg[index],
      logiskeVedlegg,
    })),
    skalTilordnes: verdier.skalTilordnes,
    mottattDato: Utils.dato.formatterDatoTilISO(verdier.mottattDato),
    forvaltningsmeldingMottaker: verdier.forvaltningsmeldingMottaker,
    ...(!journalpost.mottaksKanalErEessi && {
      avsenderID: verdier.avsenderID,
      avsenderNavn: verdier.avsenderNavn,
      avsenderType: mapAvsenderType(verdier.avsenderType, verdier.avsenderID),
    }),
  };

  if (verdier.saksnummer === OPPRETT_NY_SAK) {
    return {
      send: Api.Journalforing.opprett,
      data: {
        ...felles,
        behandlingstemaKode: verdier.behandlingstema,
        behandlingstypeKode: verdier.behandlingstype,
        fagsak: {
          sakstype: verdier.sakstype,
          sakstema: verdier.sakstema,
          soknadsperiode: {
            fom: Utils.dato.formatterDatoTilISO(verdier.periodeFraOgMed, null),
            tom: Utils.dato.formatterDatoTilISO(verdier.periodeTilOgMed, null),
          },
          land: {
            landkoder: verdier.soknadsland ?? [],
            flereLandUkjentHvilke: verdier.soknadslandFlereLandUkjentHvilke,
          },
        },
      },
    };
  }

  if (verdier.behandlingstype) {
    return {
      send: Api.Journalforing.nyVurdering,
      data: {
        ...felles,
        behandlingstemaKode: verdier.behandlingstema,
        behandlingstypeKode: verdier.behandlingstype,
        saksnummer: verdier.saksnummer,
      },
    };
  }

  return {
    send: Api.Journalforing.knytt,
    data: { ...felles, saksnummer: verdier.saksnummer, ingenVurdering: !verdier.vurderDokument },
  };
};
