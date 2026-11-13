import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import MKV from "../../../../melosyskodeverk";
import * as Utils from "../../../../utils";
import * as Forms from "../../../../felleskomponenter/forms";
import * as Nav from "../../../../navFrontend";
import * as Ikoner from "../../../../resources/images";

import { AvsenderVelgerForBruker, AvsenderVelgerForVirksomhet } from "../avsender";
import LenkeListeVelger from "../lenkelistevelger";
import JournalforingGjelder from "../journalforingGjelder";
import Komponent from "../komponent";
import { hentSammensattNavn } from "../../../../graphql/navn";
import { Journalpost } from "../../journalforingPayload";
import { useDispatch } from "../../../../hooks";

import { sokOperations } from "../../../../ducks/sok";
import { OrganisasjonOperations } from "../../../../ducks/organisasjoner";

import "./informasjon.less";

const { BRUKER, VIRKSOMHET } = MKV.Koder.aktoersroller;

const dokumenttitler = [
  { term: "Arbeidsforhold" },
  { term: "Bekreftelse på medlemskap i folketrygden" },
  { term: "Inntektsopplysninger" },
  { term: "Merknad til sak" },
  { term: "Studiedokumentasjon" },
  { term: "Søknad om medlemskap" },
  { term: "Unntak" },
  { term: "Søknad om A1 - Avklaring av trygdetilhørighet ved yrkesaktivitet innen EØS/Sveits" },
  { term: "Skjema for arbeidsgiver som sender arbeidstaker eller frilanser på midlertidig oppdrag i EØS/Sveits" },
];

interface LeggTilLogiskVedleggProps {
  leggTil: (tittel: string) => void;
}

function LeggTilLogiskVedlegg({ leggTil }: LeggTilLogiskVedleggProps) {
  const [tittel, setTittel] = useState("");
  const [feil, setFeil] = useState<string>();
  const listeId = useId();

  const lagre = () => {
    if (!tittel) {
      setFeil("Velg tittel på vedlegg fra listen eller skriv din egen");
      return;
    }
    leggTil(tittel);
    setTittel("");
  };

  return (
    <div className="listevelger__linje logiskeVedlegg-listevelger">
      <Nav.TextField
        label=""
        hideLabel
        className="listevelger__linje__input"
        placeholder="Velg eller skriv inn egen tittel"
        list={listeId}
        value={tittel}
        error={feil}
        onChange={(event) => {
          setTittel(event.target.value);
          setFeil(undefined);
        }}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (event.key === "Enter") {
            event.preventDefault();
            lagre();
          }
        }}
      />
      <Nav.Button type="button" variant="secondary" className="listevelger__linje__knapp" onClick={lagre}>
        Legg til
      </Nav.Button>
      <datalist id={listeId}>
        {dokumenttitler.map(({ term }) => (
          <option key={term} value={term} />
        ))}
      </datalist>
    </div>
  );
}

const hentNavn = async (ident: string, sokOrgnr: (orgnr: string) => Promise<any>) => {
  if (Utils.organisasjon.erOrgnrGyldig(ident)) {
    const response = await sokOrgnr(ident);
    return response?.data?.navn ?? null;
  }
  if (Utils.person.erGyldigFnrEllerDnr(ident)) {
    return hentSammensattNavn(ident);
  }
  return null;
};

interface InformasjonProps {
  journalpost: Journalpost;
  settUnderRedigering: (name: string, underRedigering: boolean) => void;
}

/** Skjemafelter for hvem dokumentet gjelder, avsender og dokumenttitler. */
function Informasjon({ journalpost, settUnderRedigering }: InformasjonProps) {
  const dispatch = useDispatch();
  const { setValue, getValues } = useFormContext();
  const [hovedpart, brukerNavn, virksomhetNavn] = useWatch({
    name: ["hovedpart", "brukerNavn", "virksomhetNavn"],
  });
  const logiskeVedlegg: string[] = useWatch({ name: "hoveddokument.logiskeVedlegg" });
  const vedlegg = journalpost.vedlegg ?? [];
  const sokOrgnr = (orgnr: string) => dispatch(OrganisasjonOperations.hent(orgnr));

  // Stabile nøkler for de logiske vedleggene, og om de er lagt til her (bare nye kan slettes).
  const nesteId = useRef(0);
  const [logiskeVedleggMeta, setLogiskeVedleggMeta] = useState(() =>
    (journalpost.hoveddokument?.logiskeVedlegg ?? []).map(() => ({ id: nesteId.current++, ny: false })),
  );

  // Bare svaret på siste oppslag skal brukes, siden et eldre svar kan komme etter et nyere.
  const sisteBrukerOppslag = useRef<string | null>(null);
  const hentBrukerNavn = (ident: string | null) => {
    sisteBrukerOppslag.current = ident;
    setValue("brukerNavn", null);
    if (!ident || !Utils.person.erGyldigFnrEllerDnr(ident)) return;
    hentSammensattNavn(ident).then((navn) => {
      if (sisteBrukerOppslag.current !== ident || Utils._isEmpty(navn)) return;
      setValue("brukerNavn", navn);
      if (getValues("hovedpart") === BRUKER && getValues("avsenderType") === MKV.Koder.avsendertyper.PERSON) {
        setValue("avsenderID", ident);
        setValue("avsenderNavn", navn);
      }
      dispatch(sokOperations.sok(ident));
    });
  };

  const sisteVirksomhetOppslag = useRef<string | null>(null);
  const hentVirksomhetNavn = (orgnr: string | null) => {
    sisteVirksomhetOppslag.current = orgnr;
    setValue("virksomhetNavn", null);
    if (!orgnr || !Utils.organisasjon.erOrgnrGyldig(orgnr)) return;
    sokOrgnr(orgnr).then((response: any) => {
      const navn = response?.data?.navn;
      if (sisteVirksomhetOppslag.current !== orgnr || Utils._isEmpty(navn)) return;
      setValue("virksomhetNavn", navn);
      setValue("avsenderType", MKV.Koder.avsendertyper.ORGANISASJON);
      setValue("avsenderID", orgnr);
      setValue("avsenderNavn", navn);
      dispatch(sokOperations.sok(orgnr));
    });
  };

  const hovedpartEndret = () => {
    hentBrukerNavn(getValues("brukerID"));
    hentVirksomhetNavn(getValues("virksomhetOrgnr"));
  };

  const sisteAvsenderOppslag = useRef<string | undefined>(undefined);
  const hentOgVisAvsender = async (ident: string) => {
    sisteAvsenderOppslag.current = ident;
    setValue("avsenderNavn", null);
    const navn = await hentNavn(ident, sokOrgnr);
    if (sisteAvsenderOppslag.current === ident && !Utils._isEmpty(navn)) {
      setValue("avsenderNavn", navn);
    }
  };

  useEffect(() => {
    const { brukerID: startBrukerID, virksomhetOrgnr: startOrgnr, avsenderID, avsenderNavn } = getValues();
    hentBrukerNavn(startBrukerID);
    hentVirksomhetNavn(startOrgnr);
    if (avsenderID && !avsenderNavn) hentOgVisAvsender(avsenderID);
  }, []);

  const leggTilLogiskVedlegg = (tittel: string) => {
    setValue("hoveddokument.logiskeVedlegg", [...logiskeVedlegg, tittel]);
    setLogiskeVedleggMeta((meta) => [...meta, { id: nesteId.current++, ny: true }]);
  };

  const slettLogiskVedlegg = (index: number) => {
    setValue(
      "hoveddokument.logiskeVedlegg",
      logiskeVedlegg.filter((_, i) => i !== index),
    );
    setLogiskeVedleggMeta((meta) => meta.filter((_, i) => i !== index));
  };

  const visNavn = (navn: string) =>
    !Utils._isEmpty(navn) && (
      <span className="bruker-eller-org-navn">
        <Nav.BodyLong weight="semibold" size="small" className="term">
          Navn:
        </Nav.BodyLong>
        <Nav.BodyLong size="small">{navn}</Nav.BodyLong>
      </span>
    );

  return (
    <div className="informasjon">
      <JournalforingGjelder
        hovedpart={hovedpart}
        journalpostBrukerID={journalpost.brukerID}
        journalpostVirksomhetOrgnr={journalpost.virksomhetOrgnr}
        onChange={hovedpartEndret}
      />

      {hovedpart === VIRKSOMHET ? (
        <Komponent
          ikon={Ikoner.Building}
          tittel="Informasjon om virksomhet"
          innhold={
            <>
              <Forms.FellesInputFnrDnrOrgnrSaksnr
                name="virksomhetOrgnr"
                label="Org.nr."
                onChange={hentVirksomhetNavn}
              />
              {visNavn(virksomhetNavn)}
            </>
          }
        />
      ) : (
        <Komponent
          ikon={Ikoner.AccountCircle}
          tittel="Informasjon om bruker"
          innhold={
            <>
              <Forms.FellesInputFnrDnrOrgnrSaksnr
                name="brukerID"
                label="Brukers f.nr/d-nr."
                onChange={hentBrukerNavn}
              />
              {visNavn(brukerNavn)}
            </>
          }
        />
      )}

      {journalpost.mottaksKanalErElektronisk ? (
        <Komponent
          ikon={Ikoner.Globe}
          tittel="Informasjon om avsender"
          innhold={
            <Nav.Row>
              <Nav.Column xs="6">
                <Nav.BodyLong weight="semibold" size="small">
                  Avsender ID
                </Nav.BodyLong>
                <Nav.BodyLong size="small">{journalpost.avsenderID}</Nav.BodyLong>
                <Nav.BodyLong weight="semibold" size="small">
                  Avsenders navn
                </Nav.BodyLong>
                <Nav.BodyLong size="small">{journalpost.avsenderNavn}</Nav.BodyLong>
              </Nav.Column>
            </Nav.Row>
          }
        />
      ) : (
        <Komponent
          ikon={Ikoner.Applicant}
          tittel="Informasjon om avsender"
          innhold={
            hovedpart === VIRKSOMHET ? (
              <AvsenderVelgerForVirksomhet mottaksKanalErElektronisk={false} />
            ) : (
              <AvsenderVelgerForBruker hentOgVisAvsender={hentOgVisAvsender} mottaksKanalErElektronisk={false} />
            )
          }
        />
      )}

      <Komponent
        ikon={Ikoner.Files}
        tittel="Dokumenter"
        innhold={
          <>
            <Forms.Datovelger
              label={
                <Nav.BodyLong weight="semibold" size="small">
                  Mottatt
                </Nav.BodyLong>
              }
              name="mottattDato"
              bredde="S"
            />

            <div className="dokumentblokk">
              <Nav.BodyLong weight="semibold" size="small">
                Hoveddokument
              </Nav.BodyLong>
              <LenkeListeVelger
                name="hoveddokument.tittel"
                muligeValg={dokumenttitler}
                settUnderRedigering={settUnderRedigering}
              />
            </div>

            <Nav.BodyLong weight="semibold" size="small">
              Vedlegg
            </Nav.BodyLong>
            {(vedlegg.length > 0 || logiskeVedlegg.length > 0) && (
              <div className="dokumentblokk">
                {vedlegg.map((dokument, index) => (
                  <LenkeListeVelger
                    key={dokument.dokumentID}
                    name={`vedlegg.${index}`}
                    muligeValg={dokumenttitler}
                    settUnderRedigering={settUnderRedigering}
                  />
                ))}
                {logiskeVedlegg.map((_, index) => (
                  <LenkeListeVelger
                    key={logiskeVedleggMeta[index]?.id ?? index}
                    name={`hoveddokument.logiskeVedlegg.${index}`}
                    muligeValg={dokumenttitler}
                    settUnderRedigering={settUnderRedigering}
                    visSlett={logiskeVedleggMeta[index]?.ny}
                    slettTittel={() => slettLogiskVedlegg(index)}
                  />
                ))}
              </div>
            )}

            <LeggTilLogiskVedlegg leggTil={leggTilLogiskVedlegg} />
          </>
        }
      />
    </div>
  );
}

export default Informasjon;
