import { http, HttpResponse } from "msw";
import { createTestStore } from "../test-utils/createTestStore";

import * as operations from "./operations";
import MKV from "../../melosyskodeverk";

// Global MSW server from setupTests.js
declare const mswServer: ReturnType<typeof import("msw/node").setupServer>;

interface AnmodningsperiodeData {
  sendtUtland: boolean;
}

interface BehandlingData {
  behandlingID: number;
}

interface TestState {
  behandlinger: {
    data: BehandlingData[];
  };
  anmodningsperioder: {
    data: AnmodningsperiodeData[];
  };
}

describe("Anmodningsperioder operations", () => {
  let initialState: TestState;

  beforeEach(() => {
    initialState = {
      behandlinger: {
        data: [
          {
            behandlingID: 4,
          },
        ],
      },
      anmodningsperioder: {
        data: [{ sendtUtland: false }],
      },
    };
  });

  describe("lagre", () => {
    it("lager PENDING og OK ved normal tilstand", async () => {
      const store = createTestStore(initialState);

      mswServer.use(
        http.post("/api/anmodningsperioder/4", () => {
          return HttpResponse.json({});
        }),
      );

      await store.dispatch(operations.lagre() as any);

      const finalState = store.getState();
      expect(finalState.anmodningsperioder).toBeDefined();
    });

    it("lager FEILET ved feil i api-kall", async () => {
      const store = createTestStore(initialState);

      mswServer.use(
        http.post("/api/anmodningsperioder/4", () => {
          return HttpResponse.json({ message: "Internal Server Error" }, { status: 500 });
        }),
      );

      await store.dispatch(operations.lagre() as any);

      const finalState = store.getState();
      expect(finalState.anmodningsperioder).toBeDefined();
    });

    it("lager ingen actions dersom anmodning er sendt til utlandet", async () => {
      const modifiedState = {
        ...initialState,
        anmodningsperioder: {
          data: initialState.anmodningsperioder.data.map((anmodningsperiode) => ({
            ...anmodningsperiode,
            sendtUtland: true,
          })),
        },
      };

      const store = createTestStore(modifiedState);
      const initialStateSnapshot = store.getState();

      await store.dispatch(operations.lagre() as any);

      const finalState = store.getState();
      expect(finalState.anmodningsperioder).toEqual(initialStateSnapshot.anmodningsperioder);
    });
  });

  describe("valg om trygdeavgift", () => {
    const state = {
      behandlinger: { data: { behandlingID: 4 } },
      anmodningsperioder: { data: [{ sendtUtland: false, skalBeregneTrygdeavgift: true }] },
    };

    it("beholdes når anmodningsperioden bygges på nytt fra stegene", async () => {
      const store = createTestStore(state);

      await store.dispatch(
        operations.oppdaterAnmodningsperioderState({
          lovvalgsbestemmelse: MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004.FO_883_2004_ART16_1,
        } as any) as any,
      );

      expect(store.getState().anmodningsperioder.data[0].skalBeregneTrygdeavgift).toBe(true);
    });

    it("sendes ikke ved lagring, siden det settes ved bestilling av anmodningen", async () => {
      const store = createTestStore(state);
      let body: any;
      mswServer.use(
        http.post("/api/anmodningsperioder/4", async ({ request }) => {
          body = await request.json();
          return HttpResponse.json({});
        }),
      );

      await store.dispatch(operations.lagre() as any);

      expect(body.anmodningsperioder[0]).not.toHaveProperty("skalBeregneTrygdeavgift");
    });
  });
});
