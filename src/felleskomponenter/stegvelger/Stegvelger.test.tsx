import { describe, it, expect, beforeEach, vi } from "vitest";
import Stegvelger from "./Stegvelger";
import { STEG, FANE_STATUS } from "./stegMotor";

/**
 * ENHETSTESTER FOR STEGVELGER
 *
 * Disse testene fokuserer på å teste individuelle metoder og ren logikk
 * i Stegvelger-komponenten uten å måtte rendre hele komponenten.
 *
 * Metodene som testes er:
 * - Stegberegning (beregnNesteSteg, beregnForrigeSteg)
 * - Steg-identifikasjon (erInngangsteg, erVedtakSteg, erSisteSteg)
 * - Feilmelding-håndtering (harMottatteOpplysningerFeilmeldinger, validerOgVisMottatteOpplysningerFeilmeldinger)
 * - PerioderStegState-bygging (hentPerioderStegState)
 *
 * VIKTIG: Full rendering av komponenten krever omfattende Redux-mocking.
 * For integrasjonstesting, bruk E2E-testene isteden.
 */

describe("Stegvelger - Component Structure", () => {
  it("kan importeres uten feil", () => {
    expect(Stegvelger).toBeDefined();
    expect(typeof Stegvelger).toBe("object"); // Redux connect returnerer en React.memo-komponent
  });

  it("STEG enum eksisterer", () => {
    expect(STEG).toBeDefined();
    expect(STEG.INNGANG).toBeDefined();
    expect(STEG.YRKESAKTIVITET).toBeDefined();
    expect(STEG.VEDTAK).toBeDefined();
  });

  it("STEG enum inneholder VURDERING_PERIODE", () => {
    expect(STEG.VURDERING_PERIODE).toBeDefined();
    expect(STEG.VURDERING_PERIODE).toBe("VURDERING_PERIODE");
  });

  it("STEG enum inneholder VURDERING_TRYGDEAVGIFT", () => {
    expect(STEG.VURDERING_TRYGDEAVGIFT).toBeDefined();
    expect(STEG.VURDERING_TRYGDEAVGIFT).toBe("VURDERING_TRYGDEAVGIFT");
  });

  it("FANE_STATUS enum eksisterer", () => {
    expect(FANE_STATUS).toBeDefined();
    expect(FANE_STATUS.UBEHANDLET).toBeDefined();
    expect(FANE_STATUS.OK).toBeDefined();
    expect(FANE_STATUS.FEIL).toBeDefined();
  });
});

interface StegvelgerInstance {
  state: {
    aktivtStegNummer: number;
    aktuelleSteg: Array<{
      id: string;
      stegPosisjon: number;
      vedtakSteg: boolean;
      tittel: string;
      status: string;
    }>;
    stegStores: Record<string, { hent: () => unknown }>;
    visMottatteOpplysningerFeilmeldinger: boolean;
  };
  props: {
    behandlingID: number;
    sakstype: string;
    mottatteOpplysningerFeilmeldinger: Record<string, unknown>;
    [key: string]: unknown;
  };
  beregnNesteSteg: () => number;
  beregnForrigeSteg: () => number;
  erInngangsteg: (stegnummer: number) => boolean;
  erVedtakSteg: (stegnummer: number) => boolean | undefined;
  erSisteSteg: (stegnummer: number) => boolean;
  harMottatteOpplysningerFeilmeldinger: () => boolean;
  hentPerioderStegState: () => Record<string, unknown>;
  validerOgVisMottatteOpplysningerFeilmeldinger: () => boolean;
  gjemMottatteOpplysningerFeilmeldinger: () => void;
  visMottatteOpplysningerFeilmeldinger: () => void;
}

describe("Stegvelger - Instance Methods", () => {
  // Vi kan teste instansmetoder ved å lage en instans av den ukoblede komponenten
  let instance: StegvelgerInstance;

  beforeEach(() => {
    // Hent den ukoblede komponenten (før Redux connect)
    const UnconnectedStegvelger = Stegvelger.WrappedComponent || Stegvelger;

    // Opprett en minimal instans med nødvendige props og state
    // @ts-expect-error - Vi bruker 'new' på en komponent for å teste instansmetoder direkte
    instance = new UnconnectedStegvelger({
      behandlingID: 1,
      sakstype: "EOS",
      stegMap: {},
      forsteSteg: STEG.INNGANG,
      redigerbart: true,
      mottatteOpplysningerFeilmeldinger: {},
      // Legg til alle påkrevde props som dummies
      anmodningsperiodesvar: [],
      arbeidsland: [],
      arbeidslandMedYrkesaktivitet: [],
      avklartefakta: {},
      behandlingsPerioder: {},
      lovvalgsperioder: [],
      oppsummering: { behandlingstype: { kode: "FORSTEGANGSBEH" } },
      saksopplysninger: {},
      vilkar: [],
      anmodningsperioder: [],
      anmodningErSendtUtland: false,
      generiskStegRedigerbart: true,
      erIDirekteTilArtikkel16Flyt: false,
      utpekingsperioder: [],
      omfattesIAnnetLand: false,
      vurderUtpekingValid: true,
      erArbeidEttLand: false,
      medfolgendeBarn: [],
      lagredeVirksomheter: [],
      soknadsperiode: {},
    });

    // Sett opp minimal state
    instance.state = {
      aktivtStegNummer: 0,
      aktuelleSteg: [
        { id: STEG.INNGANG, stegPosisjon: 0, vedtakSteg: false, tittel: "Inngang", status: FANE_STATUS.OK },
        {
          id: STEG.YRKESAKTIVITET,
          stegPosisjon: 1,
          vedtakSteg: false,
          tittel: "Yrkesaktivitet",
          status: FANE_STATUS.UBEHANDLET,
        },
        { id: STEG.VEDTAK, stegPosisjon: 2, vedtakSteg: true, tittel: "Vedtak", status: FANE_STATUS.UBEHANDLET },
      ],
      stegStores: {
        anmodningsperiodesvar: { hent: () => null },
        avklartefakta: { hent: () => null },
        lovvalgsbestemmelse: { hent: () => "ARTIKKEL_11_3_A" },
        tilleggbestemmelse: { hent: () => null },
        unntakfrabestemmelse: { hent: () => null },
        vilkaar: { hent: () => null },
        lovvalgsperiode: { hent: () => ({ fomDato: "2025-01-01", tomDato: "2025-12-31" }) },
        lovvalgsland: { hent: () => "NO" },
      },
      visMottatteOpplysningerFeilmeldinger: false,
    };
  });

  describe("beregnNesteSteg", () => {
    it("skal returnere neste stegnummer", () => {
      instance.state.aktivtStegNummer = 0;
      expect(instance.beregnNesteSteg()).toBe(1);

      instance.state.aktivtStegNummer = 1;
      expect(instance.beregnNesteSteg()).toBe(2);
    });

    it("skal fungere fra siste steg (kan gå utenfor bounds)", () => {
      instance.state.aktivtStegNummer = 2;
      expect(instance.beregnNesteSteg()).toBe(3);
    });
  });

  describe("beregnForrigeSteg", () => {
    it("skal returnere forrige stegnummer", () => {
      instance.state.aktivtStegNummer = 2;
      expect(instance.beregnForrigeSteg()).toBe(1);

      instance.state.aktivtStegNummer = 1;
      expect(instance.beregnForrigeSteg()).toBe(0);
    });

    it("skal fungere fra første steg (kan gi negativ verdi)", () => {
      instance.state.aktivtStegNummer = 0;
      expect(instance.beregnForrigeSteg()).toBe(-1);
    });
  });

  describe("erInngangsteg", () => {
    it("skal returnere true for første steg (posisjon 0)", () => {
      expect(instance.erInngangsteg(0)).toBe(true);
    });

    it("skal returnere false for andre steg", () => {
      expect(instance.erInngangsteg(1)).toBe(false);
      expect(instance.erInngangsteg(2)).toBe(false);
    });

    it("skal håndtere ugyldig stegnummer", () => {
      // Returnerer false når steg ikke finnes (undefined?.stegPosisjon === 0 er false)
      expect(instance.erInngangsteg(99)).toBe(false);
    });
  });

  describe("erVedtakSteg", () => {
    it("skal returnere true for vedtaksteg", () => {
      expect(instance.erVedtakSteg(2)).toBe(true);
    });

    it("skal returnere false for ikke-vedtaksteg", () => {
      expect(instance.erVedtakSteg(0)).toBe(false);
      expect(instance.erVedtakSteg(1)).toBe(false);
    });

    it("skal håndtere ugyldig stegnummer", () => {
      expect(instance.erVedtakSteg(99)).toBeUndefined();
    });
  });

  describe("erSisteSteg", () => {
    it("skal returnere true for siste steg", () => {
      expect(instance.erSisteSteg(2)).toBe(true);
    });

    it("skal returnere false for ikke-siste steg", () => {
      expect(instance.erSisteSteg(0)).toBe(false);
      expect(instance.erSisteSteg(1)).toBe(false);
    });

    it("skal returnere true for steg utenfor bounds", () => {
      expect(instance.erSisteSteg(3)).toBe(true);
      expect(instance.erSisteSteg(99)).toBe(true);
    });
  });

  describe("harMottatteOpplysningerFeilmeldinger", () => {
    it("skal returnere false når det ikke er feilmeldinger", () => {
      instance.props.mottatteOpplysningerFeilmeldinger = {};
      // !Utils._isEmpty({}) === false
      expect(instance.harMottatteOpplysningerFeilmeldinger()).toBe(false);
    });

    it("skal returnere true når det er feilmeldinger", () => {
      instance.props.mottatteOpplysningerFeilmeldinger = { feil: "En feilmelding" };
      // !Utils._isEmpty({feil: ...}) === true
      expect(instance.harMottatteOpplysningerFeilmeldinger()).toBe(true);
    });
  });

  describe("hentPerioderStegState", () => {
    it("skal hente perioderStegState fra alle relevante stores", () => {
      const result = instance.hentPerioderStegState();

      expect(result).toEqual({
        lovvalgsbestemmelse: "ARTIKKEL_11_3_A",
        tilleggbestemmelse: null,
        unntakfrabestemmelse: null,
        lovvalgsperiode: { fomDato: "2025-01-01", tomDato: "2025-12-31" },
        lovvalgsland: "NO",
      });
    });

    it("skal returnere struktur selv om stores returnerer null", () => {
      instance.state.stegStores = {
        lovvalgsbestemmelse: { hent: () => null },
        tilleggbestemmelse: { hent: () => null },
        unntakfrabestemmelse: { hent: () => null },
        lovvalgsperiode: { hent: () => null },
        lovvalgsland: { hent: () => null },
      };

      const result = instance.hentPerioderStegState();

      expect(result).toEqual({
        lovvalgsbestemmelse: null,
        tilleggbestemmelse: null,
        unntakfrabestemmelse: null,
        lovvalgsperiode: null,
        lovvalgsland: null,
      });
    });
  });

  describe("validerOgVisMottatteOpplysningerFeilmeldinger", () => {
    it("skal returnere true og kalle gjemMottatteOpplysningerFeilmeldinger når det ikke er feil", () => {
      instance.props.mottatteOpplysningerFeilmeldinger = {};
      let gjemKalt = false;
      instance.gjemMottatteOpplysningerFeilmeldinger = () => {
        gjemKalt = true;
      };

      const result = instance.validerOgVisMottatteOpplysningerFeilmeldinger();

      expect(result).toBe(true);
      expect(gjemKalt).toBe(true);
    });

    it("skal returnere false og kalle visMottatteOpplysningerFeilmeldinger når det er feil", () => {
      instance.props.mottatteOpplysningerFeilmeldinger = { feil: "Feilmelding" };
      let visKalt = false;
      instance.visMottatteOpplysningerFeilmeldinger = () => {
        visKalt = true;
      };

      const result = instance.validerOgVisMottatteOpplysningerFeilmeldinger();

      expect(result).toBe(false);
      expect(visKalt).toBe(true);
    });
  });
});

describe("Stegvelger - lagring av lovvalgsperioder ved stegbytte", () => {
  const lagSteg = (id: string, stegPosisjon: number) => ({
    id,
    stegPosisjon,
    vedtakSteg: id === STEG.VEDTAK,
    tittel: id,
    status: FANE_STATUS.OK,
  });

  const lagInstans = (stegIder: string[], aktivtStegNummer: number) => {
    const UnconnectedStegvelger = Stegvelger.WrappedComponent || Stegvelger;
    // Vi bruker 'new' på en komponent for å teste instansmetoder direkte
    const instance = new (UnconnectedStegvelger as any)({
      sakstype: "EU_EOS",
      redigerbart: true,
      anmodningErSendtUtland: true,
      oppsummering: { behandlingstema: { kode: "ARBEID_KUN_NORGE" } },
      oppdaterPerioderState: vi.fn().mockResolvedValue(undefined),
      lagreLovvalgsperioderHandler: vi.fn().mockResolvedValue(undefined),
      lagreMottatteOpplysningerHandler: vi.fn().mockResolvedValue(undefined),
    });
    instance.state = { aktivtStegNummer, aktuelleSteg: stegIder.map(lagSteg) };
    instance.setState = vi.fn();
    instance.oppdaterAktuelleSteg = vi.fn();
    return instance;
  };

  const flytMedPeriodesteg = [STEG.INNGANG, STEG.VURDERING_PERIODE, STEG.VURDERING_TRYGDEAVGIFT, STEG.VEDTAK];

  it("lagrer når man forlater periodesteget", async () => {
    const instance = lagInstans(flytMedPeriodesteg, 1);
    await instance.tilSteg(2);
    expect(instance.props.lagreLovvalgsperioderHandler).toHaveBeenCalled();
  });

  it("lagrer ikke når man forlater andre steg i en flyt med periodesteg", async () => {
    const instance = lagInstans(flytMedPeriodesteg, 2);
    await instance.tilSteg(3);
    expect(instance.props.lagreLovvalgsperioderHandler).not.toHaveBeenCalled();
  });

  it("lagrer ved hvert stegbytte i en flyt uten periodesteg", async () => {
    const instance = lagInstans([STEG.INNGANG, STEG.YRKESAKTIVITET, STEG.VEDTAK], 0);
    await instance.tilSteg(1);
    expect(instance.props.lagreLovvalgsperioderHandler).toHaveBeenCalled();
  });
});

describe("Stegvelger - oppdatering av registeropplysninger", () => {
  const steg = [STEG.INNGANG, STEG.VURDERING_PERIODE, STEG.VURDERING_TRYGDEAVGIFT, STEG.VEDTAK].map(
    (id, stegPosisjon) => ({ id, stegPosisjon }),
  );

  const lagInstans = (aktivtStegNummer: number) => {
    const UnconnectedStegvelger = Stegvelger.WrappedComponent || Stegvelger;
    const instance = new (UnconnectedStegvelger as any)({});
    instance.state = { aktivtStegNummer, aktuelleSteg: steg };
    instance.resetTilForsteSteg = vi.fn();
    instance.oppdaterAktuelleSteg = vi.fn();
    return instance;
  };

  const lagProps = (behandlingOppfriskes: boolean) => ({
    behandlingOppfriskes,
    oppsummering: { behandlingsstatus: { kode: "UNDER_BEHANDLING" } },
  });

  const oppfrisk = (instance: any, stegNårFerdig: number) => {
    instance.props = lagProps(true);
    instance.componentDidUpdate(lagProps(false), instance.state);
    instance.state = { ...instance.state, aktivtStegNummer: stegNårFerdig };
    instance.props = lagProps(false);
    instance.componentDidUpdate(lagProps(true), instance.state);
  };

  it("går tilbake til første steg når oppfrisk startes etter første steg", () => {
    const instance = lagInstans(2);
    oppfrisk(instance, 2);
    expect(instance.resetTilForsteSteg).toHaveBeenLastCalledWith(true);
  });

  it("beholder steget når oppfrisk startet på første steg blir ferdig etter at saksbehandler har gått videre", () => {
    const instance = lagInstans(0);
    oppfrisk(instance, 1);
    expect(instance.resetTilForsteSteg).toHaveBeenCalledTimes(1);
    expect(instance.resetTilForsteSteg).toHaveBeenCalledWith(false);
    expect(instance.oppdaterAktuelleSteg).toHaveBeenLastCalledWith(1, true);
  });
});
