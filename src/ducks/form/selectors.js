/**
 * Selectors
 * -----------------------------------------------------------------------------------------
 * Målet med selectorer er å samle funksjonalitet som behandler, itererer og omformer
 * data slik at denne logikken kan benyttes flere steder i applikasjonen - ikke bare ett sted.
 */

import { createSelector } from "reselect";
import * as KV from "../../kodeverk";
import * as Utils from "../../utils";

import soknadSchema from "./soknadSchema";
import { lagYupToReduxformErrorMapper } from "../../yup";

import { behandlingerSelectors } from "../behandlinger";
import { MottatteOpplysningerTypeSelector } from "../mottatteOpplysninger/selectors";
import { fagsakSelectors } from "../fagsaker";
import { flytSelectors } from "../flyt";
import { soknadensFeltfeil, soknadsverdier } from "../menypanel/soknadsbilde";

const getFormState = (state, formName, defaultValue = {}) =>
  state.form[formName] ? state.form[formName] : defaultValue;

export const RegisteredFieldsSelector = Utils._memoize((formName) =>
  createSelector(
    (state) => state,
    (state) => getFormState(state, formName).registeredFields || [],
  ),
);

export const SoknadFormSelector = createSelector(
  (state) => getFormState(state, KV.Form.SOKNAD, {}),
  (soknadForm) => soknadForm || {},
);

export const SoknadFormValuesSelector = createSelector(SoknadFormSelector, (soknadForm) => soknadForm.values);

const tomtObjekt = {};

const oppgittAdresse = (soknad) => ({
  husnummerEtasjeLeilighet: soknad.oppgittAdresseHusnummerEtasjeLeilighet,
  gatenavn: soknad.oppgittAdresseGatenavn,
  region: soknad.oppgittAdresseRegion,
  postnummer: soknad.oppgittAdressePostnummer,
  poststed: soknad.oppgittAdressePoststed,
  landkode: soknad.oppgittAdresseLand,
  tilleggsnavn: soknad.oppgittAdresseTilleggsnavn,
  postboks: soknad.oppgittAdressePostboks,
  coAdressenavn: soknad.coAdressenavn,
});

export const SoknadOppgittAdresseSelector = createSelector(
  (state) => SoknadFormValuesSelector(state) ?? tomtObjekt,
  oppgittAdresse,
);

const harAdresseverdier = (adresse) => !Object.values(adresse).every((felt) => Utils._isNil(felt) || felt === "");

export const SoknadOppgittAdresseHarVerdierSelector = createSelector(
  (state) => SoknadOppgittAdresseSelector(state),
  harAdresseverdier,
);

const lagFeilselector = (velgFeltfeil, velgVerdier) =>
  createSelector(
    velgFeltfeil,
    (state) => velgVerdier(state) ?? tomtObjekt,
    (state) => flytSelectors.HarUnntaksregistreringFlytSelector(state),
    (state) => behandlingerSelectors.BehandlingstemaKodeSelector(state),
    (state) => MottatteOpplysningerTypeSelector(state),
    (state) => fagsakSelectors.SakstypeKodeSelector(state),
    (
      soknadformSyncErrors,
      soknadformValues,
      harUnntaksregistreringFlyt,
      behandlingstema,
      mottatteOpplysningerType,
      sakstype,
    ) => {
      const settings = {
        context: {
          skalOppgittAdresseValideres: harAdresseverdier(oppgittAdresse(soknadformValues)),
          harUnntaksregistreringFlyt,
          behandlingstema,
          mottatteOpplysningerType,
          sakstype,
        },
      };
      /* syncErrors forsvinner fra redux-form state når et felt ikke blir rendret lenger(dette skjer når man er ferdig
    med å editere et EditerbartElement). Dette forårsaket at valideringer av menypunkter ikke dukket opp.
    Validerer derfor formValues her og merger med syncErrors. */
      const soknadformErrors = lagYupToReduxformErrorMapper(soknadSchema, settings)(soknadformValues);

      return Utils._merge(soknadformErrors, soknadformSyncErrors);
    },
  );

export const SoknadErrorsSelector = lagFeilselector(
  (state) => SoknadFormSelector(state).syncErrors ?? tomtObjekt,
  SoknadFormValuesSelector,
);
export const SoknadsbildeErrorsSelector = lagFeilselector(soknadensFeltfeil, soknadsverdier);

const finnPanelFeil = (errors) => {
  const panelerOgFeil = Utils.finnVerdierMedKey(errors, "panel", true);
  const unikePanelerMedFeilNavn = Utils._uniqBy(panelerOgFeil, "panel").map(({ panel }) => panel);

  const panelFeil = unikePanelerMedFeilNavn.map((panelNavn) => ({
    panel: panelNavn,
    feil: panelerOgFeil
      .map(({ panel, undertittel, melding }) => {
        if (panelNavn === panel) {
          return undertittel ? `${undertittel} - ${melding}` : melding;
        }
        return null;
      })
      .filter((v) => v !== null),
  }));

  return panelFeil;
};

export const PanelFeilSelector = createSelector(SoknadsbildeErrorsSelector, finnPanelFeil);
