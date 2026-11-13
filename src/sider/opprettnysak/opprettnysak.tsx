import { useEffect, useState } from "react";
import { connect, ConnectedProps, useDispatch } from "react-redux";
import { FieldValues, FormProvider, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { RootState } from "AppTypes";
import { ThunkDispatch } from "redux-thunk";
import { AnyAction } from "redux";

import MKV from "../../melosyskodeverk";
import * as Nav from "../../navFrontend";
import * as Forms from "../../felleskomponenter/forms";
import * as Mui from "../../felleskomponenter/ui";
import * as Ikoner from "../../resources/images";
import * as Api from "../../services/api";
import * as Utils from "../../utils";

import { landkoderOperations, landkoderSelectors } from "../../ducks/landkoder";
import { OrganisasjonOperations } from "../../ducks/organisasjoner";
import { sokOperations, sokSelectors } from "../../ducks/sok";
import { fagsakOperations } from "../../ducks/fagsaker";

import Knapperad from "../../felleskomponenter/knapperad";
import { Feilmeldinger } from "../../felleskomponenter/feilmeldinger";
import { hentSammensattNavn } from "../../graphql/navn";
import { FagsakVelger } from "../../felleskomponenter/fagsakVelger";
import { OPPRETT_NY_SAK, skalViseSoknadsperiodeOgLand } from "../../felleskomponenter/fagsakVelger/utils";

import IdentOgNavn from "./komponenter/identOgNavn";

import opprettNySakSchema from "./opprettnysakSchema";
import "./opprettnysak.less";
import { Spinner } from "../../felleskomponenter/spinner";
import { HStack } from "@navikt/ds-react";
import { EnkelNavBox } from "../../felleskomponenter/enkelNavBox";
import { oppgaverOperations } from "../../ducks/oppgaver";
import { OpprettNyOppgave } from "./komponenter/opprettNyOppgave";

const { BRUKER, VIRKSOMHET } = MKV.Koder.aktoersroller;

export interface OpprettNySakFormData {
  behandlingstema: string;
  behandlingstype: string;
  periodeFraOgMed: string;
  periodeTilOgMed: string;
  soknadslandFlereLandUkjentHvilke: boolean;
  soknadsland: [];
  opprettBehandling: boolean;
  saksnummer: string;
  sakstype: string;
  sakstema: string;
  brukerID: string;
  skalTilordnes: boolean;
  hovedpart: string;
  brukerNavn: string;
  virksomhetOrgnr: string;
  virksomhetNavn: string;
  mottaksdato: string;
  behandlingsaarsakType: string;
  behandlingsaarsakFritekst?: string;
}

const lagDefaultValues = () => ({
  skalTilordnes: false,
  hovedpart: BRUKER,
  brukerID: null,
  brukerNavn: null,
  virksomhetOrgnr: null,
  virksomhetNavn: null,
  opprettBehandling: true,
  mottaksdato: Utils.dato.dateTilNorskString(new Date()),
});

const mapStateToProps = (state: RootState) => ({
  fagsakListe: sokSelectors.FagsakSokSelector(state),
  landkoderListe: landkoderSelectors.LandkoderSelector(state),
});

const mapDispatchToProps = (dispatch: ThunkDispatch<RootState, unknown, AnyAction>) => ({
  lagNySak: (body: Api.Fagsaker.fagsak.OpprettReqDto) => dispatch(fagsakOperations.lagNySak(body)),
  lagNyBehandlingForSak: (saksnummer: string, body: Api.Fagsaker.fagsak.OpprettReqDto) =>
    dispatch(fagsakOperations.lagNyBehandlingForSak(saksnummer, body)),
  hentFagsakListe: (fnrEllerOrgnr: string) => dispatch(sokOperations.sok(fnrEllerOrgnr)),
  hentLandkoder: () => dispatch(landkoderOperations.hentLandkoder()),
  sokOrgnr: (orgnr: string) => dispatch(OrganisasjonOperations.hent(orgnr)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

type PropsFromRedux = ConnectedProps<typeof connector>;

type OpprettNySakProps = {
  tilForsiden: () => void;
} & PropsFromRedux;

function OpprettNySak({
  tilForsiden,
  lagNySak,
  lagNyBehandlingForSak,
  hentFagsakListe,
  fagsakListe,
  sokOrgnr,
  hentLandkoder,
  landkoderListe,
}: OpprettNySakProps) {
  const [visFeilmeldinger, setVisFeilmeldinger] = useState(false);
  const [fagsakerOgOppgaverHentes, setFagsakerOgOppgaverHentes] = useState(false);
  const dispatch = useDispatch();
  const metoder = useForm({
    defaultValues: lagDefaultValues(),
    resolver: yupResolver<FieldValues, unknown, FieldValues>(opprettNySakSchema),
  });
  const {
    control,
    setValue,
    trigger,
    handleSubmit,
    formState: { errors, isSubmitted, isSubmitting },
  } = metoder;
  const verdier = useWatch({ control });
  const { hovedpart, brukerID, brukerNavn, virksomhetOrgnr, virksomhetNavn } = verdier;

  // Som i redux-form: etter første innsending valideres hele skjemaet ved hver endring,
  // slik at feil som avhenger av andre felt forsvinner når de rettes.
  useEffect(() => {
    if (isSubmitted) trigger();
  }, [verdier, isSubmitted]);

  const nullstillFelt = (felt: string, verdi: unknown = null) => setValue(felt, verdi);
  useEffect(() => {
    hentLandkoder();
    return () => {
      dispatch(fagsakOperations.resetFagsakState());
    };
  }, []);

  const hentBruker = async (personIdent: string) => {
    if (Utils.person.erGyldigFnrEllerDnr(personIdent)) {
      const navn = await hentSammensattNavn(personIdent);
      setValue("brukerNavn", navn);
      setFagsakerOgOppgaverHentes(true);
      await hentFagsakListe(personIdent);
      setFagsakerOgOppgaverHentes(false);
    } else {
      nullstillFelt("brukerNavn");
    }
  };

  const hentVirksomhet = async (orgnr: string) => {
    if (Utils.organisasjon.erOrgnrGyldig(orgnr)) {
      const response = await sokOrgnr(orgnr);
      const navn = response?.data.navn;
      setValue("virksomhetNavn", navn);
      setFagsakerOgOppgaverHentes(true);
      await hentFagsakListe(virksomhetOrgnr);
      setFagsakerOgOppgaverHentes(false);
    } else {
      nullstillFelt("virksomhetNavn");
    }
  };

  useEffect(() => {
    hentBruker(brukerID);
  }, [brukerID]);

  useEffect(() => {
    hentVirksomhet(virksomhetOrgnr);
  }, [virksomhetOrgnr]);

  const byttHovedpart = (nyHovedpart: string) => {
    if (nyHovedpart === BRUKER) {
      nullstillFelt("virksomhetOrgnr");
      nullstillFelt("virksomhetNavn");
    }
    if (nyHovedpart === VIRKSOMHET) {
      nullstillFelt("brukerID");
      nullstillFelt("brukerNavn");
    }
  };

  const dataForOpprettSak = (
    {
      sakstype,
      sakstema,
      behandlingstema,
      behandlingstype,
      periodeFraOgMed,
      periodeTilOgMed,
      soknadsland,
      soknadslandFlereLandUkjentHvilke,
    }: OpprettNySakFormData,
    fellesData: Api.Fagsaker.fagsak.OpprettReqDto,
  ) => {
    const skalSendePeriodeOgLand = skalViseSoknadsperiodeOgLand(sakstype, sakstema, behandlingstema, behandlingstype);

    const fom = skalSendePeriodeOgLand && periodeFraOgMed ? Utils.dato.formatterDatoTilISO(periodeFraOgMed) : null;
    const tom = skalSendePeriodeOgLand && periodeTilOgMed ? Utils.dato.formatterDatoTilISO(periodeTilOgMed) : null;

    const soknadDto = {
      periode: { fom, tom },
      land: {
        landkoder: skalSendePeriodeOgLand ? soknadsland : [],
        flereLandUkjentHvilke: skalSendePeriodeOgLand && soknadslandFlereLandUkjentHvilke,
      },
    };

    return {
      ...fellesData,
      hovedpart: verdier.hovedpart,
      brukerID: verdier.brukerID,
      virksomhetOrgnr: verdier.virksomhetOrgnr,
      sakstype,
      sakstema,
      soknadDto,
    };
  };

  const opprett = async (skjema: FieldValues) => {
    const {
      behandlingstema,
      behandlingstype,
      saksnummer,
      skalTilordnes,
      mottaksdato,
      behandlingsaarsakType,
      behandlingsaarsakFritekst,
    } = skjema as OpprettNySakFormData;
    const fellesData = {
      behandlingstema,
      behandlingstype,
      skalTilordnes,
      mottaksdato: Utils.dato.formatterDatoTilISO(mottaksdato) as string,
      behandlingsaarsakType,
      behandlingsaarsakFritekst:
        behandlingsaarsakType === MKV.Koder.behandlinger.behandlingsaarsaktyper.FRITEKST
          ? behandlingsaarsakFritekst
          : undefined,
    };

    if (saksnummer !== OPPRETT_NY_SAK) {
      await lagNyBehandlingForSak(saksnummer, fellesData);
    } else {
      await lagNySak(dataForOpprettSak(skjema as OpprettNySakFormData, fellesData));
    }

    const refreshOversiktDelayMillis = 2500;
    setTimeout(() => dispatch(oppgaverOperations.oversikt()), refreshOversiktDelayMillis * 3);
  };

  const nullstillFormVerdier = () => {
    nullstillFelt("sakstype");
    nullstillFelt("sakstema");
    nullstillFelt("behandlingstema");
    nullstillFelt("behandlingstype");
    nullstillFelt("periodeFraOgMed");
    nullstillFelt("periodeTilOgMed");
    nullstillFelt("soknadslandFlereLandUkjentHvilke");
    nullstillFelt("soknadsland", []);
    setVisFeilmeldinger(false);
  };

  const bekreft = () => {
    setVisFeilmeldinger(true);
    return handleSubmit(opprett)();
  };

  const hovedpartErBruker = hovedpart === BRUKER;
  const visFagsakOgOppgaveVelger = brukerNavn || virksomhetNavn;
  const feilmeldinger = Object.fromEntries(
    Object.entries(errors).map(([felt, feil]) => [felt, feil?.message as { melding?: string }]),
  );

  return (
    <FormProvider {...metoder}>
      <Nav.Container fluid className="opprettnysak">
        <Nav.Row>
          <Nav.Column xs="8">
            <Nav.Column xs="8">
              <div className="seksjon">
                <Mui.Undertittel
                  tekst="Hvem skal saken opprettes på?"
                  ikon={Ikoner.FindAccount}
                  className="undertittel"
                  understrek
                />
                <div className="innrykk">
                  <Forms.RadioGroup
                    name="hovedpart"
                    onChange={byttHovedpart}
                    legend=""
                    hideLegend
                    size="medium"
                    className="horisontal_radiogruppe"
                  >
                    <HStack gap="space-12" justify="space-between">
                      <EnkelNavBox focused={hovedpartErBruker}>
                        <Nav.Radio value={BRUKER}>Bruker</Nav.Radio>
                      </EnkelNavBox>
                      <EnkelNavBox focused={!hovedpartErBruker}>
                        <Nav.Radio value={VIRKSOMHET}>Virksomhet</Nav.Radio>
                      </EnkelNavBox>
                    </HStack>
                  </Forms.RadioGroup>
                </div>
              </div>
              <div className="seksjon">
                {hovedpartErBruker ? (
                  <IdentOgNavn
                    tittel="Informasjon om bruker"
                    feltNavn="brukerID"
                    label="Brukers f.nr. eller d-nr.:"
                    navn={brukerNavn}
                  />
                ) : (
                  <IdentOgNavn
                    tittel="Informasjon om virksomhet"
                    feltNavn="virksomhetOrgnr"
                    label="Organisasjonsnummer:"
                    navn={virksomhetNavn}
                  />
                )}
              </div>
              {visFagsakOgOppgaveVelger && (
                <>
                  <div className="seksjon">
                    <Mui.Undertittel
                      tekst="Knytt til eksisterende sak eller opprett ny"
                      ikon={Ikoner.Links}
                      className="undertittel"
                      understrek
                    />
                    {fagsakerOgOppgaverHentes ? (
                      <Spinner />
                    ) : (
                      <div className="innrykk">
                        <FagsakVelger
                          fagsakListe={fagsakListe}
                          landkoder={landkoderListe}
                          nullstillFormVerdier={nullstillFormVerdier}
                        />
                      </div>
                    )}
                  </div>
                  <div className="seksjon">
                    <Mui.Undertittel
                      tekst="Oppgi mottaksdato og behandlingsårsak"
                      ikon={Ikoner.CheckList}
                      className="undertittel"
                      understrek
                    />
                    {fagsakerOgOppgaverHentes ? (
                      <Spinner />
                    ) : (
                      <div className="innrykk">
                        <OpprettNyOppgave />
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="seksjon">
                <Forms.Checkbox name="skalTilordnes" label="Legg behandlingen i mine oppgaver" />
                {visFeilmeldinger && !Utils._isEmpty(feilmeldinger) && (
                  <Nav.Alert variant="error" className="feilmelding">
                    {Utils.feilmelding.syncErrorsTilFeilmelding(feilmeldinger)}
                  </Nav.Alert>
                )}
                <Feilmeldinger className="feilmelding" />
                <Knapperad
                  bekreft={bekreft}
                  bekreftTekst="Opprett ny behandling"
                  bekreftRedigerbart={!fagsakerOgOppgaverHentes}
                  avbryt={tilForsiden}
                  avbrytTekst="Avbryt"
                  redigerbart
                  spinner={isSubmitting}
                />
              </div>
            </Nav.Column>
          </Nav.Column>
        </Nav.Row>
      </Nav.Container>
    </FormProvider>
  );
}

export default connector(OpprettNySak);
