import { createSelector } from "reselect";
import { BehandlingIDSelector } from "../behandlinger/selectors";

const tomListe = [];
const tommeFeil = {};

export default function soknadsbildeReducer(state = null, action) {
  return action.type === "menypanel/soknadsbilde" ? action.payload : state;
}

export const soknadsbilde = (behandlingID, verdier, feltfeil) => ({
  type: "menypanel/soknadsbilde",
  payload: verdier ? { behandlingID, verdier, feltfeil } : null,
});

const velgSoknadsbilde = (state) =>
  state.soknadsbilde?.behandlingID === BehandlingIDSelector(state) ? state.soknadsbilde : null;

export const soknadErKlar = (state) => Boolean(velgSoknadsbilde(state));
export const soknadsverdier = (state) => velgSoknadsbilde(state)?.verdier;
export const soknadensFeltfeil = (state) => velgSoknadsbilde(state)?.feltfeil ?? tommeFeil;

export const maritimtArbeid = createSelector(soknadsverdier, (verdier) =>
  verdier ? [...(verdier.arbeidsstedOffshore ?? []), ...(verdier.arbeidsstedSkip ?? [])] : tomListe,
);
