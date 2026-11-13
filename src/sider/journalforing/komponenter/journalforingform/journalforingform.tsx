import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FieldErrors, FieldValues, FormProvider, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { RootState } from "AppTypes";

import * as Api from "../../../../services/api";
import MKV, { MKVUtils } from "../../../../melosyskodeverk";
import * as Ikoner from "../../../../resources/images";
import * as KV from "../../../../kodeverk";
import * as Utils from "../../../../utils";
import * as Forms from "../../../../felleskomponenter/forms";
import { extractMessage } from "../../../../felleskomponenter/forms/misc/mapFeilmelding";
import * as Nav from "../../../../navFrontend";

import { landkoderSelectors } from "../../../../ducks/landkoder";
import { sokSelectors } from "../../../../ducks/sok";

import Informasjon from "./informasjon";
import { FagsakVelger } from "../../../../felleskomponenter/fagsakVelger";
import SendForvaltningsMelding, { AdresseOpplysninger } from "../sendForvaltningsMelding";
import Komponent, { KomponentUtenOverskrift } from "../komponent";
import Fotknapper from "../fotknapper";
import JournalforingSchema from "../journalforingSchema";
import { Journalpost, lagStartverdier } from "../../journalforingPayload";
import { OPPRETT_NY_SAK } from "../../../../felleskomponenter/fagsakVelger/utils";
import { FagsakOppsummering } from "../../../../services/modules/types";
import "./journalforingform.less";

const { BRUKER } = MKV.Koder.aktoersroller;
const { ANNEN_PERSON_ELLER_VIRKSOMHET } = KV.AvsenderTyper;

const skalViseForvaltningsmelding = (verdier: FieldValues, fagsakListe: FagsakOppsummering[]) => {
  const { saksnummer, hovedpart, sakstema, behandlingstype } = verdier;
  const { FØRSTEGANG, NY_VURDERING } = MKV.Koder.behandlinger.behandlingstyper;
  if (hovedpart !== BRUKER) return false;
  if (saksnummer === OPPRETT_NY_SAK) {
    return (
      sakstema === MKV.Koder.sakstemaer.MEDLEMSKAP_LOVVALG &&
      (behandlingstype === FØRSTEGANG || behandlingstype === NY_VURDERING)
    );
  }
  const valgtFagsak = fagsakListe.find((sak) => sak.saksnummer === saksnummer);
  return valgtFagsak?.sakstema?.kode === MKV.Koder.sakstemaer.MEDLEMSKAP_LOVVALG && behandlingstype === NY_VURDERING;
};

const harAdresse = async (ident: string) => {
  if (!(Utils.person.erGyldigFnrEllerDnr(ident) || Utils.organisasjon.erOrgnrGyldig(ident))) return false;
  const data = Utils.person.erGyldigFnrEllerDnr(ident) ? { brukerID: ident } : { orgnr: ident };
  try {
    const res = await Api.Kontroll.kontrollerAdresse(data);
    return !(res.kontrollfeilList?.length > 0);
  } catch {
    return false;
  }
};

/** Feltfeil fra react-hook-form har meldingen i message; resten (type, ref) skal ikke vises. */
const samleFeilmeldinger = (feil: unknown): string[] => {
  if (!feil || typeof feil !== "object") return [];
  if ("message" in feil) {
    const melding = extractMessage(feil.message);
    return melding ? [melding] : [];
  }
  return Object.entries(feil)
    .filter(([key]) => key !== "ref")
    .flatMap(([, verdi]) => samleFeilmeldinger(verdi));
};

/** Yup bruker hakeparentes for indekser i stien, react-hook-form bruker punktum. */
const tilYupSti = (name: string) => name.replace(/\.(\d+)/g, "[$1]");

interface JournalforingFormProps {
  journalpost: Journalpost;
  journalfør: (verdier: FieldValues) => Promise<void>;
  avbrytJournalforing: () => void;
}

function JournalforingForm({ journalpost, journalfør, avbrytJournalforing }: JournalforingFormProps) {
  const fagsakListe: FagsakOppsummering[] = useSelector(sokSelectors.FagsakSokSelector);
  const fagsakerHentes = useSelector(sokSelectors.SokPendingSelector);
  const landkoder = useSelector((state: RootState) => landkoderSelectors.LandkoderSelector(state));
  const [titlerUnderRedigering, setTitlerUnderRedigering] = useState<string[]>([]);
  const [adresseOpplysninger, setAdresseOpplysninger] = useState<AdresseOpplysninger | null>(null);

  const metoder = useForm({
    defaultValues: lagStartverdier(journalpost),
    resolver: yupResolver<FieldValues, unknown, FieldValues>(JournalforingSchema),
    context: {
      erAvsenderPreutfylt: Boolean(journalpost.avsenderID && journalpost.avsenderNavn && journalpost.avsenderType),
      mottaksKanalErEessi: journalpost.mottaksKanalErEessi,
      titlerUnderRedigering,
    },
  });
  const {
    control,
    setValue,
    trigger,
    handleSubmit,
    formState: { errors, isSubmitted, isSubmitting },
  } = metoder;
  const verdier = useWatch({ control });
  const { brukerID, brukerNavn, virksomhetNavn, avsenderType, avsenderID, saksnummer } = verdier;

  useEffect(() => {
    if (isSubmitted) trigger();
  }, [verdier, isSubmitted, titlerUnderRedigering]);

  const settUnderRedigering = (name: string, underRedigering: boolean) => {
    const sti = tilYupSti(name);
    setTitlerUnderRedigering((titler) =>
      underRedigering ? [...titler.filter((t) => t !== sti), sti] : titler.filter((t) => t !== sti),
    );
  };

  // Sakstype beholdes, siden den kan være satt ut fra landet til en utenlandsk trygdemyndighet.
  const nullstillFormVerdier = () => {
    ["sakstema", "behandlingstema", "behandlingstype", "periodeFraOgMed", "periodeTilOgMed"].forEach((felt) =>
      setValue(felt, null),
    );
    setValue("soknadsland", []);
    setValue("soknadslandFlereLandUkjentHvilke", false);
  };

  const visForvaltningsmelding = skalViseForvaltningsmelding(verdier, fagsakListe);
  const visFagsakVelger = brukerNavn || virksomhetNavn;
  const visSkalTilordnes = !fagsakListe.find(
    (sak) =>
      sak.saksnummer === saksnummer &&
      MKVUtils.erOpphørtEllerHenlagtEllerBortfaltEllerAnnullertEllerVideresendt(sak.saksstatus.kode),
  );

  useEffect(() => {
    if (!visForvaltningsmelding) {
      setValue("forvaltningsmeldingMottaker", MKV.Koder.forvaltningsmeldingMottaker.INGEN);
    }
  }, [visForvaltningsmelding]);

  useEffect(() => {
    let aktuell = true;
    setAdresseOpplysninger(null);
    if (!avsenderType || (!brukerID && !avsenderID)) return undefined;

    Promise.all([
      Utils.person.erGyldigFnrEllerDnr(brukerID) ? harAdresse(brukerID) : false,
      avsenderType === ANNEN_PERSON_ELLER_VIRKSOMHET ? harAdresse(avsenderID) : false,
    ]).then(([harBrukerAdresse, harAvsenderAdresse]) => {
      if (aktuell) setAdresseOpplysninger({ harBrukerAdresse, harAvsenderAdresse });
    });
    return () => {
      aktuell = false;
    };
  }, [brukerID, avsenderID, avsenderType]);

  const feilmeldinger = samleFeilmeldinger(errors as FieldErrors);

  return (
    <FormProvider {...metoder}>
      <form onSubmit={handleSubmit(journalfør)} className="journalforingform">
        <Informasjon journalpost={journalpost} settUnderRedigering={settUnderRedigering} />

        {visFagsakVelger && (
          <Komponent
            ikon={Ikoner.Links}
            tittel="Knytt til eksisterende sak eller opprett ny sak"
            innhold={
              <FagsakVelger
                erJournalføring
                fagsakListe={fagsakListe}
                landkoder={landkoder}
                nullstillFormVerdier={nullstillFormVerdier}
                fagsakerHentes={fagsakerHentes}
              />
            }
          />
        )}

        {visForvaltningsmelding && adresseOpplysninger && (
          <Komponent
            ikon={Ikoner.Hourglass}
            tittel="Melding om saksbehandlingstid"
            innhold={<SendForvaltningsMelding avsenderType={avsenderType} adresseOpplysninger={adresseOpplysninger} />}
          />
        )}

        <KomponentUtenOverskrift
          innhold={
            <>
              {visSkalTilordnes && <Forms.Checkbox name="skalTilordnes" label="Legg behandlingen i mine oppgaver" />}
              {isSubmitted && feilmeldinger.length > 0 && (
                <Nav.Alert variant="error" className="feilmelding">
                  {Utils.feilmelding.syncErrorsTilFeilmelding(
                    Object.fromEntries(feilmeldinger.map((melding) => [melding, { melding }])),
                  )}
                </Nav.Alert>
              )}
              <Fotknapper avbrytJournalforing={avbrytJournalforing} spinner={isSubmitting} />
            </>
          }
        />
      </form>
    </FormProvider>
  );
}

export default JournalforingForm;
