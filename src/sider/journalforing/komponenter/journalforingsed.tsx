import { useEffect } from "react";
import { FieldValues, FormProvider, useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import * as Nav from "../../../navFrontend";
import * as Forms from "../../../felleskomponenter/forms";
import * as Ikoner from "../../../resources/images";
import { hentSammensattNavn } from "../../../graphql/navn";

import Komponent from "./komponent";
import Fotknapper from "./fotknapper";
import journalforingsedSchema from "./journalforingsedSchema";
import { Journalpost } from "../journalforingPayload";

interface JournalforingSEDProps {
  journalpost: Journalpost;
  journalfør: (verdier: FieldValues) => Promise<void>;
  avbrytJournalforing: () => void;
}

function JournalforingSED({ journalpost, journalfør, avbrytJournalforing }: JournalforingSEDProps) {
  const metoder = useForm({
    defaultValues: { brukerID: journalpost.brukerID ?? "", brukerNavn: undefined },
    resolver: yupResolver<FieldValues, unknown, FieldValues>(journalforingsedSchema),
  });
  const {
    control,
    getValues,
    setValue,
    handleSubmit,
    formState: { isSubmitting },
  } = metoder;
  const brukerNavn = useWatch({ control, name: "brukerNavn" });

  const hentBruker = async () => {
    const brukerID = getValues("brukerID");
    if (!brukerID) return;
    try {
      setValue("brukerNavn", await hentSammensattNavn(brukerID));
    } catch {
      setValue("brukerNavn", "");
    }
  };

  useEffect(() => {
    hentBruker();
  }, []);

  const { behandlingsInformasjon } = journalpost;

  return (
    <FormProvider {...metoder}>
      <form onSubmit={handleSubmit(journalfør)}>
        <Komponent
          ikon={Ikoner.AccountCircle}
          tittel="Informasjon om bruker"
          innhold={
            <Nav.Row>
              <Nav.Column xs="6">
                <Forms.Input name="brukerID" label="Brukers f.nr. eller d-nr." onBlur={hentBruker} />
                {brukerNavn && (
                  <div className="brukerNavn">
                    <Nav.BodyLong weight="semibold" size="small">
                      Brukers fulle navn
                    </Nav.BodyLong>
                    <Nav.BodyLong size="small">{brukerNavn}</Nav.BodyLong>
                  </div>
                )}
              </Nav.Column>
            </Nav.Row>
          }
        />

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
        <Komponent
          ikon={Ikoner.ParagraphTwoColumns}
          tittel="Saksinformasjon"
          innhold={
            <Nav.Row>
              <Nav.Column xs="5">
                <Nav.BodyLong weight="semibold" size="small">
                  Sakstype
                </Nav.BodyLong>
                <Nav.BodyLong size="small">{behandlingsInformasjon?.sakstype.term}</Nav.BodyLong>
              </Nav.Column>
              <Nav.Column xs="7">
                <Nav.BodyLong weight="semibold" size="small">
                  Behandlingstema
                </Nav.BodyLong>
                <Nav.BodyLong size="small">{behandlingsInformasjon?.behandlingstema.term}</Nav.BodyLong>
              </Nav.Column>
            </Nav.Row>
          }
        />

        <Fotknapper avbrytJournalforing={avbrytJournalforing} spinner={isSubmitting} />
      </form>
    </FormProvider>
  );
}

export default JournalforingSED;
