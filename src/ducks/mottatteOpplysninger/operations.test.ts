import { describe, expect, beforeEach, it } from "vitest";
import { http, HttpResponse } from "msw";
import { configureStore } from "@reduxjs/toolkit";
import { change, destroy, initialize, registerField } from "redux-form";
import { createTestStore } from "../test-utils/createTestStore";
import { reduserMedSoknadsbilde } from "../../reducer";
import { soknadErKlar, soknadsverdier } from "../menypanel/soknadsbilde";
import { FEILET as BEHANDLING_FEILET, OK as BEHANDLING_OK, RESET as BEHANDLING_RESET } from "../behandlinger/types";
import { oppdaterVerdier } from "../vurderUtpeking/actions";

import MKV from "../../melosyskodeverk";

import * as KV from "../../kodeverk";
import * as operations from "./operations";
import { OK as OPPLYSNINGER_OK } from "./types";

// Global MSW server from setupTests.js
declare const mswServer: ReturnType<typeof import("msw/node").setupServer>;

const { NO, DK } = MKV.Koder.landkoder;

interface TestState {
  behandlinger: {
    data: {
      behandlingID: number;
      oppsummering: {
        behandlingstema: {
          kode: string | undefined;
        };
      };
    };
  };
  mottatteOpplysninger: {
    data: {
      data: {
        juridiskArbeidsgiverNorge: any;
        personOpplysninger: any;
        foretakUtland: any;
        oppholdUtland: any;
        bosted: any;
        selvstendigArbeid: any;
        soeknadsland: any;
        periode: any;
        arbeidPaaLand: any;
        maritimtArbeid: any[];
        luftfartBaser: any[];
        loennOgGodtgjoerelse: any;
        arbeidsgiversBekreftelse: any;
        arbeidssituasjonOgOevrig: any;
        utenlandsoppdraget: any;
        trygdedekning: any;
        representantIUtlandet: any;
        overgangsregelbestemmelser: any[];
        ytterligereInformasjon: any;
        ikkeYrkesaktivSituasjontype: any;
        avsenderland: any;
        lovvalgsland: any;
      };
      type: string;
    };
    status?: string;
  };
  fagsaker: {
    data: {
      sakstype: {
        kode: string;
      };
    };
  };
}

describe("MottatteOpplysninger operations", () => {
  let initialState: TestState;

  const opprettStoreMedSoknadsbilde = () => {
    const store = configureStore({ reducer: reduserMedSoknadsbilde });
    store.dispatch({ type: BEHANDLING_OK, data: initialState.behandlinger.data });
    store.dispatch({ type: OPPLYSNINGER_OK, data: initialState.mottatteOpplysninger.data });
    return store;
  };

  beforeEach(() => {
    initialState = {
      behandlinger: {
        data: {
          behandlingID: 4,
          oppsummering: {
            behandlingstema: {
              kode: undefined,
            },
          },
        },
      },
      mottatteOpplysninger: {
        data: {
          data: {
            juridiskArbeidsgiverNorge: {},
            personOpplysninger: {},
            foretakUtland: {},
            oppholdUtland: {},
            bosted: {},
            selvstendigArbeid: {},
            soeknadsland: {},
            periode: {},
            arbeidPaaLand: {},
            maritimtArbeid: [],
            luftfartBaser: [],
            loennOgGodtgjoerelse: {},
            arbeidsgiversBekreftelse: {},
            arbeidssituasjonOgOevrig: {},
            utenlandsoppdraget: {},
            trygdedekning: null,
            representantIUtlandet: {},
            overgangsregelbestemmelser: [],
            ytterligereInformasjon: {},
            ikkeYrkesaktivSituasjontype: null,
            avsenderland: null,
            lovvalgsland: null,
          },
          type: MKV.Koder.mottatteopplysningertyper.SØKNAD_A1_YRKESAKTIVE_EØS,
        },
      },
      fagsaker: {
        data: {
          sakstype: {
            kode: "EU_EOS",
          },
        },
      },
    };
  });

  describe("lagre", () => {
    const typer = MKV.Koder.mottatteopplysningertyper;
    it.each([typer.SED, typer.SØKNAD_A1_YRKESAKTIVE_EØS])(
      "sender ikke %s fra forrige behandling mens neste søknad lastes",
      async (type) => {
        initialState.mottatteOpplysninger.data.type = type;
        const store = opprettStoreMedSoknadsbilde();
        store.dispatch(initialize(KV.Form.SOKNAD, { soknadsland: { landkoder: [NO] } }));
        store.dispatch({ type: BEHANDLING_OK, data: { behandlingID: 5 } });
        const kall: string[] = [];
        mswServer.use(
          http.post("/api/mottatteopplysninger/:id", ({ request }) => {
            kall.push(request.url);
            return HttpResponse.json({});
          }),
        );

        await store.dispatch(operations.lagre());

        expect(kall).toEqual([]);
      },
    );

    const eøsFelter = [
      "loennOgGodtgjoerelse",
      "arbeidsgiversBekreftelse",
      "arbeidssituasjonOgOevrig",
      "utenlandsoppdraget",
    ];

    it.each([
      [typer.SØKNAD_A1_UTSENDTE_ARBEIDSTAKERE_EØS, eøsFelter],
      [typer.SØKNAD_A1_YRKESAKTIVE_EØS, eøsFelter],
      [typer.SØKNAD_YRKESAKTIVE_NORGE_ELLER_UTENFOR_EØS, ["trygdedekning", "representantIUtlandet"]],
      [typer.SØKNAD_IKKE_YRKESAKTIV, ["ikkeYrkesaktivSituasjontype"]],
      [typer.ANMODNING_ELLER_ATTEST, ["avsenderland", "lovvalgsland"]],
      [typer.SED, ["overgangsregelbestemmelser", "ytterligereInformasjon"]],
    ] as const)("sender nylig endrede søknadsverdier og riktige felter for %s", async (type, typefelter) => {
      initialState.mottatteOpplysninger.data.type = type;
      const store = opprettStoreMedSoknadsbilde();
      if (type === typer.SED) store.dispatch(oppdaterVerdier({ overgangsregelbestemmelser: ["ART_87_8"] }));
      store.dispatch(
        initialize(KV.Form.SOKNAD, {
          soknadsland: { landkoder: [NO], flereLandUkjentHvilke: false },
          arbeidsforholdUtland: [],
          selvstendigNaeringsvirksomhetUtland: [],
          arbeidsstedOffshore: [],
          arbeidsstedSkip: [],
          arbeidPaaLand: { fysiskeArbeidssteder: [] },
          juridiskArbeidsgiverNorge: { ekstraArbeidsgivere: [] },
          arbeidsstedFly: [],
          selvstendigForetak: [],
          loennOgGodtgjoerelse: {},
          arbeidssituasjonOgOevrig: {},
          utenlandsoppdraget: { samletUtsendingsperiode: {} },
          medfolgendeBarn: [],
          medfolgendeEktefelleSamboer: [],
          trygdedekning: null,
          ikkeYrkesaktivSituasjontype: null,
          foedestedOgLand: null,
          avsenderland: DK,
          lovvalgsland: NO,
        }),
      );

      let payload: { data: Record<string, unknown> } | undefined;
      mswServer.use(
        http.post("/api/mottatteopplysninger/4", async ({ request }) => {
          payload = (await request.json()) as typeof payload;
          return HttpResponse.json({});
        }),
      );

      store.dispatch(change(KV.Form.SOKNAD, "soknadsland.landkoder", [DK]));
      await store.dispatch(operations.lagre());

      expect(payload?.data.soeknadsland).toEqual({ landkoder: [DK], flereLandUkjentHvilke: false });
      if (type === typer.SED) expect(payload?.data.overgangsregelbestemmelser).toEqual(["ART_87_8"]);
      expect(Object.keys(payload?.data ?? {}).sort()).toEqual(
        [
          "juridiskArbeidsgiverNorge",
          "personOpplysninger",
          "foretakUtland",
          "oppholdUtland",
          "bosted",
          "selvstendigArbeid",
          "soeknadsland",
          "periode",
          "arbeidPaaLand",
          "maritimtArbeid",
          "luftfartBaser",
          ...typefelter,
        ].sort(),
      );
      expect(store.getState().mottatteOpplysninger.status).toBe("OK");
    });

    it("lagrer registrering uten søknadsskjema", async () => {
      initialState.mottatteOpplysninger.data.type = typer.ANMODNING_ELLER_ATTEST;
      initialState.mottatteOpplysninger.data.data.avsenderland = DK;
      const store = opprettStoreMedSoknadsbilde();
      let payload: unknown;
      mswServer.use(
        http.post("/api/mottatteopplysninger/4", async ({ request }) => {
          payload = await request.json();
          return HttpResponse.json({});
        }),
      );
      await store.dispatch(operations.lagreFraState());
      expect(payload).toMatchObject({ data: { avsenderland: DK } });
    });

    it("lager FEILET ved feil i api-kall", async () => {
      mswServer.use(
        http.post("/api/mottatteopplysninger/:behandlingId", () =>
          HttpResponse.json({ message: "Internal Server Error" }, { status: 500 }),
        ),
      );

      const store = createTestStore(initialState);

      await store.dispatch(operations.lagreFraState() as any);

      const finalState = store.getState();
      expect(finalState.mottatteOpplysninger.data).toBeDefined();
      expect(finalState.mottatteOpplysninger.status).toBe("ERROR");
    });
  });

  describe("hent", () => {
    it("henter mottatteOpplysninger og lager OK action", async () => {
      const mockData = {
        brukerID: "12345678901",
        periode: {
          fom: "2024-01-01",
          tom: "2024-12-31",
        },
      };

      mswServer.use(http.get("/api/mottatteopplysninger/:behandlingId", () => HttpResponse.json(mockData)));

      const store = createTestStore(initialState);

      await store.dispatch(operations.hent(4) as any);

      const finalState = store.getState();
      expect(finalState.mottatteOpplysninger.data).toEqual(mockData);
      expect(finalState.mottatteOpplysninger.status).toBe("OK");
    });
  });

  describe("oppdaterPeriode", () => {
    it("oppdaterer periode", () => {
      const store = createTestStore(initialState);

      store.dispatch(operations.oppdaterPeriode({ tom: "tom", fom: "fom" }) as any);

      const finalState = store.getState();
      expect(finalState.mottatteOpplysninger.data.data.periode).toEqual({
        fom: "fom",
        tom: "tom",
      });
    });
  });

  describe("resetState", () => {
    it("reseterer state", () => {
      const stateWithData = {
        ...initialState,
        mottatteOpplysninger: {
          data: { some: "data" },
          status: "ERROR",
        },
      };

      const store = createTestStore(stateWithData);

      store.dispatch(operations.resetState());

      const finalState = store.getState();
      expect(finalState.mottatteOpplysninger.data).toEqual({});
      expect(finalState.mottatteOpplysninger.status).toBe("NOT_STARTED");
    });
  });

  describe("oppdaterState", () => {
    it.each([BEHANDLING_FEILET, BEHANDLING_RESET])(
      "beholder redigeringer ved %s, men skjuler dem til samme behandling er tilbake",
      (type) => {
        const store = opprettStoreMedSoknadsbilde();
        store.dispatch(initialize(KV.Form.SOKNAD, { avsenderland: NO }));
        store.dispatch(change(KV.Form.SOKNAD, "avsenderland", DK));

        store.dispatch({ type });
        expect(soknadsverdier(store.getState())).toBeUndefined();

        store.dispatch({ type: BEHANDLING_OK, data: initialState.behandlinger.data });
        expect(soknadsverdier(store.getState())).toMatchObject({ avsenderland: DK });
      },
    );

    it("rydder opp ved avmontering mens behandlingen mangler", () => {
      const store = opprettStoreMedSoknadsbilde();
      store.dispatch(initialize(KV.Form.SOKNAD, { avsenderland: NO }));
      store.dispatch({ type: BEHANDLING_FEILET });
      store.dispatch(destroy(KV.Form.SOKNAD));
      expect(store.getState().soknadsbilde).toBeNull();
    });

    it("beholder redigerte felt ved oppfrisking, men ikke når behandlingen byttes", () => {
      const store = opprettStoreMedSoknadsbilde();
      const initialiser = (land: string) => store.dispatch(initialize(KV.Form.SOKNAD, { avsenderland: land }, true));
      initialiser(NO);
      store.dispatch(registerField(KV.Form.SOKNAD, "avsenderland", "Field"));
      store.dispatch(change(KV.Form.SOKNAD, "avsenderland", DK));
      initialiser("FI");
      expect(soknadsverdier(store.getState())?.avsenderland).toBe(DK);

      store.dispatch({ type: BEHANDLING_OK, data: { behandlingID: 5 } });
      initialiser(NO);
      expect(soknadsverdier(store.getState())?.avsenderland).toBe(NO);
    });

    it("venter på ny initialisering etter behandlingsbytte og nullstiller ved avmontering", () => {
      const store = opprettStoreMedSoknadsbilde();
      expect(soknadErKlar(store.getState())).toBe(false);
      store.dispatch(initialize(KV.Form.SOKNAD, { soknadsland: { landkoder: [NO] } }));
      expect(soknadErKlar(store.getState())).toBe(true);

      store.dispatch({ type: BEHANDLING_OK, data: { behandlingID: 5 } });
      store.dispatch(change(KV.Form.SOKNAD, "soknadsland.landkoder", [DK]));
      expect(soknadErKlar(store.getState())).toBe(false);
      store.dispatch(initialize(KV.Form.SOKNAD, { soknadsland: { landkoder: [DK] } }));
      expect(soknadErKlar(store.getState())).toBe(true);
      store.dispatch(destroy(KV.Form.SOKNAD));
      expect(soknadErKlar(store.getState())).toBe(false);
    });
  });

  describe("oppdaterSoeknadsland", () => {
    it("oppdaterer soeknadsland", () => {
      const store = createTestStore(initialState);

      store.dispatch(operations.oppdaterSoeknadsland([DK, NO], true) as any);

      const finalState = store.getState();
      expect(finalState.mottatteOpplysninger.data.data.soeknadsland).toEqual({
        landkoder: [DK, NO],
        flereLandUkjentHvilke: true,
      });
    });
  });
});
