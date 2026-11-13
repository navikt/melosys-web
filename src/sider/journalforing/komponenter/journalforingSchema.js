import { array, boolean, object, string } from "yup";

import MKV from "../../../melosyskodeverk";
import * as Utils from "../../../utils";
import * as KV from "../../../kodeverk";
import { OPPRETT_NY_SAK, skalViseSoknadsperiodeOgLand } from "../../../felleskomponenter/fagsakVelger/utils";

const {
  MAA_FYLLES_UT,
  SKRIV_INN_GYLDIG_ORGNR_FNR_DNR,
  SKRIV_INN_GYLDIG_FNR_ELLER_DNR,
  FANT_INGEN_NAVN_PA_FNR_ELLER_DNR,
  SKRIV_INN_GYLDIG_ORGNR,
  FANT_INGEN_NAVN_PA_ORGNR,
  VELG_MINST_ETT_LAND,
  VELG_MINST_TO_LAND,
  SKRIV_INN_KUN_NUMMER,
} = KV.Feilmeldinger;
const { BRUKER, VIRKSOMHET } = MKV.Koder.aktoersroller;

const FINNER_IKKE_NAVN_PA_AVSENDER = { melding: "Finner ikke navn på avsender" };
const FANT_INGEN_NAVN_PA_ORGNR_FNR_ELLER_DNR = { melding: "Fant ingen navn på oppgitt org.nr., f.nr. eller d-nr." };
const VELG_DOKUMENTTITTEL_FRA_LISTEN_ELLER_SKRIV_DIN_EGEN = {
  melding: "Velg dokumenttittel fra listen eller skriv din egen",
};
const VELG_HVILKEN_SAK_DU_ONSKER_A_KNYTTE_JOURNALFORINGEN_MOT = {
  melding: "Velg hvilken sak du ønsker å knytte journalføringen mot",
};
const DU_MA_LAGRE_TITTEL_VEDLEGG = { melding: "Du må lagre tittel på vedlegg" };
const DU_MA_LAGRE_TITTEL_HOVEDDOKUMENT = { melding: "Du må lagre tittel på hoveddokument" };
const VELG_ETT_LAND_UTENLANDSK_TRYGDEMYNDIGHET = { melding: "Velg land til avsender: utenlandsk trygdemyndighet" };
const VELG_EN_AVSENDER = { melding: "Velg en avsender" };
const OPPGI_AVSENDER = { melding: "Oppgi avsender" };

const lagMelding = (felt) => ({ melding: `${felt} må fylles ut` });

const erNySak = (saksnummer) => saksnummer === OPPRETT_NY_SAK;
const erEksisterendeSak = (saksnummer) => !!saksnummer && !erNySak(saksnummer);

const kreverPeriode = (saksnummer, sakstype, sakstema, behandlingstema, behandlingstype) =>
  erNySak(saksnummer) && skalViseSoknadsperiodeOgLand(sakstype, sakstema, behandlingstema, behandlingstype);

const kreverLand = (saksnummer, sakstype, sakstema, behandlingstema, behandlingstype, flereLandUkjentHvilke) =>
  !flereLandUkjentHvilke && kreverPeriode(saksnummer, sakstype, sakstema, behandlingstema, behandlingstype);

const annenPersonEllerVirksomhetOgIkkePreutfyltAvsender = (avsenderType, erAvsenderPreutfylt) => {
  return avsenderType === KV.AvsenderTyper.ANNEN_PERSON_ELLER_VIRKSOMHET && !erAvsenderPreutfylt;
};

const erFritekst = (avsenderType) => avsenderType === KV.AvsenderTyper.FRITEKST;

/** Context-verdien titlerUnderRedigering er feltstiene til titlene som er åpnet for redigering og ikke lagret. */
const erIkkeUnderRedigering = (feilmelding) => ({
  name: "erIkkeUnderRedigering",
  message: feilmelding,
  test: (value, { path, options }) => !options?.context?.titlerUnderRedigering?.includes(path),
});

const hoveddokument = object().shape({
  tittel: string()
    .required(VELG_DOKUMENTTITTEL_FRA_LISTEN_ELLER_SKRIV_DIN_EGEN)
    .test(erIkkeUnderRedigering(DU_MA_LAGRE_TITTEL_HOVEDDOKUMENT)),
  logiskeVedlegg: array().of(
    string()
      .required(VELG_DOKUMENTTITTEL_FRA_LISTEN_ELLER_SKRIV_DIN_EGEN)
      .test(erIkkeUnderRedigering(DU_MA_LAGRE_TITTEL_VEDLEGG)),
  ),
});

const erBruker = (hovedpart) => hovedpart === BRUKER;
const erVirksomhet = (hovedpart) => hovedpart === VIRKSOMHET;

const journalforing = object().shape({
  hovedpart: string().required(MAA_FYLLES_UT),
  brukerID: string()
    .when("hovedpart", {
      is: erBruker,
      then: (schema) => schema.erFnrEllerDnr(SKRIV_INN_GYLDIG_FNR_ELLER_DNR).required(SKRIV_INN_GYLDIG_FNR_ELLER_DNR),
      otherwise: (schema) => schema.nullable(),
    })
    .when(["hovedpart", "brukerNavn"], {
      is: (hovedpart, navn) => erBruker(hovedpart) && Utils._isEmpty(navn),
      then: (schema) => schema.harIkkeFnrEllerDnrLengde(FANT_INGEN_NAVN_PA_FNR_ELLER_DNR),
      otherwise: (schema) => schema.nullable(),
    }),
  brukerNavn: string().nullable(),
  virksomhetOrgnr: string()
    .when("hovedpart", {
      is: erVirksomhet,
      then: (schema) => schema.erOrgnr(SKRIV_INN_GYLDIG_ORGNR).required(SKRIV_INN_GYLDIG_ORGNR),
      otherwise: (schema) => schema.nullable(),
    })
    .when(["hovedpart", "virksomhetNavn"], {
      is: (hovedpart, navn) => erVirksomhet(hovedpart) && Utils._isEmpty(navn),
      then: (schema) => schema.harIkkeOrgnrLengde(FANT_INGEN_NAVN_PA_ORGNR),
      otherwise: (schema) => schema.nullable(),
    }),
  virksomhetNavn: string().nullable(),

  avsenderID: string()
    .when(["avsenderType", "$erAvsenderPreutfylt"], {
      is: annenPersonEllerVirksomhetOgIkkePreutfyltAvsender,
      then: (schema) =>
        schema
          .erNummerTolerererEttMellomrom(SKRIV_INN_KUN_NUMMER)
          .erFnrEllerDnrEllerOrgnrTolererEttMellomrom(SKRIV_INN_GYLDIG_ORGNR_FNR_DNR)
          .when("avsenderNavn", {
            is: Utils._isEmpty,
            then: (schemaInner) =>
              schemaInner.harIkkeOrgnrFnrEllerDnrLengdeTolerererEttMellomrom(FANT_INGEN_NAVN_PA_ORGNR_FNR_ELLER_DNR),
            otherwise: (schemaInner) => schemaInner.nullable(),
          }),
      otherwise: (schema) => schema.nullable(),
    })
    .when(["hovedpart", "avsenderType"], {
      is: (journalføringGjelder, avsenderType) => erVirksomhet(journalføringGjelder) && !erFritekst(avsenderType),
      then: (schema) => schema.required(SKRIV_INN_GYLDIG_ORGNR).erOrgnr(SKRIV_INN_GYLDIG_ORGNR),
      otherwise: (schema) => schema.nullable(),
    }),
  avsenderNavn: string().when("$mottaksKanalErEessi", {
    is: false,
    then: (schema) =>
      schema.when("avsenderType", {
        is: erFritekst,
        then: (schemaInner) => schemaInner.required(OPPGI_AVSENDER),
        otherwise: (schemaInner) => schemaInner.required(FINNER_IKKE_NAVN_PA_AVSENDER),
      }),
    otherwise: (schema) => schema.nullable(),
  }),
  avsenderType: string().when("$erAvsenderPreutfylt", {
    is: false,
    then: (schema) => schema.ensure().required(VELG_EN_AVSENDER),
    otherwise: (schema) => schema.nullable(),
  }),
  utenlandskTrygdemyndighetLandkode: string().when(["avsenderType", "$mottaksKanalErEessi"], {
    is: (avsendertype, mottaksKanalErEessi) =>
      avsendertype === MKV.Koder.avsendertyper.UTENLANDSK_TRYGDEMYNDIGHET && !mottaksKanalErEessi,
    then: (schema) => schema.required(VELG_ETT_LAND_UTENLANDSK_TRYGDEMYNDIGHET),
    otherwise: (schema) => schema.nullable(),
  }),

  mottattDato: string().erGyldigDato().required(MAA_FYLLES_UT),

  saksnummer: string().required(VELG_HVILKEN_SAK_DU_ONSKER_A_KNYTTE_JOURNALFORINGEN_MOT),
  sakstype: string().when("saksnummer", {
    is: erNySak,
    then: (schema) => schema.required(lagMelding("Sakstype")),
    otherwise: (schema) => schema.nullable(),
  }),
  sakstema: string().when("saksnummer", {
    is: erNySak,
    then: (schema) => schema.required(lagMelding("Sakstema")),
    otherwise: (schema) => schema.nullable(),
  }),
  behandlingstema: string().when(["saksnummer", "opprettBehandling"], {
    is: (saksnummer, opprettBehandling) => erNySak(saksnummer) || (erEksisterendeSak(saksnummer) && opprettBehandling),
    then: (schema) => schema.required(lagMelding("Behandlingstema")),
    otherwise: (schema) => schema.nullable(),
  }),
  behandlingstype: string().when(["saksnummer", "opprettBehandling"], {
    is: (saksnummer, opprettBehandling) => erNySak(saksnummer) || (erEksisterendeSak(saksnummer) && opprettBehandling),
    then: (schema) => schema.required(lagMelding("Behandlingstype")),
    otherwise: (schema) => schema.nullable(),
  }),
  periodeFraOgMed: string().when(["saksnummer", "sakstype", "sakstema", "behandlingstema", "behandlingstype"], {
    is: kreverPeriode,
    then: (schema) => schema.erGyldigDato().required(MAA_FYLLES_UT),
    otherwise: (schema) => schema.nullable(),
  }),
  periodeTilOgMed: string().nullable().erEtterDatofelt("periodeFraOgMed").erGyldigDato(),
  soknadsland: array()
    .of(string())
    .when(
      ["saksnummer", "sakstype", "sakstema", "behandlingstema", "behandlingstype", "soknadslandFlereLandUkjentHvilke"],
      {
        is: kreverLand,
        then: (schema) =>
          schema.when("behandlingstema", {
            is: MKV.Koder.behandlinger.behandlingstema.ARBEID_FLERE_LAND,
            then: (schemaInner) => schemaInner.min(2, VELG_MINST_TO_LAND),
            otherwise: (schemaInner) => schemaInner.min(1, VELG_MINST_ETT_LAND),
          }),
        otherwise: (schema) => schema.nullable(),
      },
    ),

  /* Følgene felter viser ingen feilmeldinger til bruker, men må være en del av skjemaet for å kunne benytte .when() for andre felter. */
  hoveddokument,
  soknadslandFlereLandUkjentHvilke: boolean(),
  opprettBehandling: boolean().nullable(),
});

export default journalforing;
