import * as Types from "./types";

const initialState: Types.State = {
  verdier: null,
  gyldig: true,
};

export default function reducer(state = initialState, action: Types.Action): Types.State {
  switch (action.type) {
    case Types.OPPDATER_VERDIER:
      return { ...state, verdier: action.verdier };
    case Types.OPPDATER_GYLDIG:
      return { ...state, gyldig: action.gyldig };
    case Types.NULLSTILL:
      return initialState;
    default:
      return state;
  }
}
