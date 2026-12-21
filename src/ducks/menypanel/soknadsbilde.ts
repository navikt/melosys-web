import type { RootState } from "AppTypes";
import { createSelector } from "reselect";
import type { ArbeidsstedOffshore, ArbeidsstedSkip } from "../../kodeverk/form";
import { BehandlingIDSelector } from "../behandlinger/selectors";

type Verdier = Record<string, unknown> & {
  arbeidsstedOffshore?: ArbeidsstedOffshore[];
  arbeidsstedSkip?: ArbeidsstedSkip[];
};

const tomListe: (ArbeidsstedOffshore | ArbeidsstedSkip)[] = [];
const tommeFeil = {};

export const soknadsbilde = (behandlingID: number, verdier: Verdier | undefined, feltfeil: unknown) => ({
  type: "menypanel/soknadsbilde" as const,
  payload: verdier ? { behandlingID, verdier, feltfeil } : null,
});

type SoknadsbildeAction = ReturnType<typeof soknadsbilde>;

export default function soknadsbildeReducer(state: SoknadsbildeAction["payload"] = null, action: SoknadsbildeAction) {
  return action.type === "menypanel/soknadsbilde" ? action.payload : state;
}

const velgSoknadsbilde = (state: RootState) =>
  state.soknadsbilde?.behandlingID === BehandlingIDSelector(state) ? state.soknadsbilde : null;

export const soknadErKlar = (state: RootState) => Boolean(velgSoknadsbilde(state));
export const soknadsverdier = (state: RootState) => velgSoknadsbilde(state)?.verdier;
export const soknadensFeltfeil = (state: RootState) => velgSoknadsbilde(state)?.feltfeil ?? tommeFeil;

export const maritimtArbeid = createSelector(soknadsverdier, (verdier) =>
  verdier ? [...(verdier.arbeidsstedOffshore ?? []), ...(verdier.arbeidsstedSkip ?? [])] : tomListe,
);
