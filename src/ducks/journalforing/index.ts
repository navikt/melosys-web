import * as journalforingOperations from "./operations";
import * as journalforingSelectors from "./selectors";
import * as journalforingActions from "./actions";
import * as journalforingTypes from "./types";

import journalforingReducers from "./reducers";

export { journalforingOperations, journalforingSelectors, journalforingTypes, journalforingActions };
export type { KnyttTilSakData } from "./operations";
export type { Sak } from "./types";

export default journalforingReducers;
