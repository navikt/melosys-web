import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../ducks/test-utils/renderWithProviders";
import { lovvalgsperioderOperations } from "../../ducks/lovvalgsperioder";
import Stegvelger from "./stegvelger";
import { FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND } from "../../utils/dato";

declare const mswServer: ReturnType<typeof import("msw/node").setupServer>;

const falskeSteg = vi.hoisted(() => ({ props: {} as Record<string, any> }));

// Stegene er erstattet med steg som bare tar vare på propsene, så testene kan kalle handlerne slik de ekte stegene gjør.
vi.mock("./stegKomponenter", () => {
  const lagSteg = (navn: string) =>
    function FalskSteg(props: any) {
      falskeSteg.props[navn] = props;
      return null;
    };
  return {
    VurderingInngang: lagSteg("INNGANG"),
    VurderingAvklarVirksomhet: lagSteg("AVKLAR_VIRKSOMHET"),
    VurderingBestemmelse: lagSteg("BESTEMMELSE"),
    VurderingTrygdeavgift: lagSteg("TRYGDEAVGIFT"),
    VurderingFamilie: lagSteg("FAMILIE"),
    VurderingVedtak: lagSteg("VEDTAK"),
  };
});

const BEHANDLING_ID = 123;
const MED_TRYGDEAVGIFT = ["INNGANG", "AVKLAR_VIRKSOMHET", "BESTEMMELSE", "TRYGDEAVGIFT"];

const LAGRET_LOVVALGSPERIODE = {
  periodeID: "1001",
  fomDato: "2026-01-01",
  tomDato: "2026-12-31",
  lovvalgsbestemmelse: "UK_ART6_1",
  lovvalgsland: "NO",
  innvilgelsesResultat: "INNVILGET",
  trygdeDekning: "FULL_DEKNING_FTRL",
  medlemskapstype: "PLIKTIG",
  medlemskapsperiodeID: "77",
};

const STANDARD_RESULTAT = {
  lovvalgsperiodeFom: "2026-01-01",
  lovvalgsperiodeTom: "2026-12-31",
  bestemmelse: "UK_ART6_1",
};

// TRYGDEAVGIFT er FERDIG bare når statusen er gyldig, som i regelen i melosys-trygdeavtale.
const lagFlyt = (stegNavn: string[], resultat: Record<string, unknown> = STANDARD_RESULTAT) => ({
  steg: stegNavn.map((navn, nummer) => ({
    navn,
    status: navn === "TRYGDEAVGIFT" && !resultat.erTrygdeavgiftGyldig ? "IKKE_FERDIG" : "FERDIG",
    nummer,
  })),
  resultat: { ...resultat } as Record<string, unknown>,
  data: { landValg: [], landValgUtenStøtte: [] },
});

// Reglene i melosys-trygdeavtale: en endret periode eller bestemmelse nullstiller statusen, og stegene etter
// TRYGDEAVGIFT finnes bare når statusen er gyldig.
const flytEtterSvar = (forrige: ReturnType<typeof lagFlyt>, svar: Record<string, unknown>) => {
  const periodeErEndret = ["lovvalgsperiodeFom", "lovvalgsperiodeTom", "bestemmelse"].some(
    (felt) => svar[felt] !== forrige.resultat[felt],
  );
  const resultat = periodeErEndret ? { ...svar, erTrygdeavgiftGyldig: false } : svar;
  const stegNavn = forrige.steg.map((steg) => steg.navn);
  const etterTrygdeavgift = stegNavn.indexOf("TRYGDEAVGIFT") + 1;
  if (etterTrygdeavgift === 0) return { ...forrige, resultat };

  const tilOgMedTrygdeavgift = stegNavn.slice(0, etterTrygdeavgift);
  const senereSteg = stegNavn.length > etterTrygdeavgift ? stegNavn.slice(etterTrygdeavgift) : ["FAMILIE"];
  return lagFlyt(
    resultat.erTrygdeavgiftGyldig ? [...tilOgMedTrygdeavgift, ...senereSteg] : tilOgMedTrygdeavgift,
    resultat,
  );
};

// Falsk melosys-trygdeavtale og melosys-api: flyten lagrer resultatet fra hver PUT, og melosys-api lagrer lovvalgsperiodene.
const server = {
  flyt: lagFlyt([]),
  antallFlytoppdateringer: 0,
  lovvalgsperioder: [] as Record<string, unknown>[],
  lagringer: [] as unknown[],
  holdLagringer: false,
  ventendeLagringer: [] as (() => void)[],
  lagringFeiler: false,
  lesingFeiler: false,
  pågåendeLagringer: 0,
  maksSamtidigeLagringer: 0,
};

const renderStegvelger = ({
  redigerbart = true,
  lovvalgsperioder = { data: [LAGRET_LOVVALGSPERIODE], status: "OK" } as Record<string, unknown>,
  oppsummering = {} as Record<string, unknown>,
} = {}) =>
  renderWithProviders(<Stegvelger />, {
    preloadedState: {
      behandlinger: { data: { behandlingID: BEHANDLING_ID, redigerbart, oppsummering } },
      lovvalgsperioder,
      // En gyldig søknad, ellers stopper stegvelgeren navigeringen med feilmeldinger for mottatte opplysninger.
      soknadsbilde: {
        behandlingID: BEHANDLING_ID,
        verdier: { soknadsperiodeFom: "01.01.2026", foedestedOgLand: { foedested: "Oslo", foedeland: "NO" } },
      },
    },
  });

const svarIFlyten = (navn: string, endring: Record<string, unknown>) =>
  act(async () => {
    const { oppdaterFlyt, resultat } = falskeSteg.props[navn];
    oppdaterFlyt({ ...resultat, ...endring });
  });

const ventPåFlytsvar = (navn: string, endring: Record<string, unknown>) =>
  waitFor(() => expect(falskeSteg.props[navn].resultat).toMatchObject(endring));

// En lagring starter rett etter flytsvaret. Ventetiden gir den tid til å nå den falske serveren.
const ventLitt = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));

// oppdaterFlyt venter 200 ms før PUT-en går (debounce).
const ventPåFlytoppdatering = () => act(() => new Promise((resolve) => setTimeout(resolve, 400)));

const åpneSteg = async (tittel: string) => {
  const fane = await screen.findByRole("button", { name: tittel });
  await act(async () => fireEvent.click(fane));
};

const rapporterTrygdeavgiftStatus = (erGyldig: boolean) =>
  act(async () => falskeSteg.props.TRYGDEAVGIFT.oppdaterStatus(erGyldig));

describe("Stegvelger for Avtaleland", () => {
  beforeEach(() => {
    falskeSteg.props = {};
    server.flyt = lagFlyt(MED_TRYGDEAVGIFT);
    server.antallFlytoppdateringer = 0;
    server.lovvalgsperioder = [LAGRET_LOVVALGSPERIODE];
    server.lagringer = [];
    server.holdLagringer = false;
    server.ventendeLagringer = [];
    server.lagringFeiler = false;
    server.lesingFeiler = false;
    server.pågåendeLagringer = 0;
    server.maksSamtidigeLagringer = 0;
    mswServer.use(
      http.get("/trygdeavtale-flyt/:behandlingID", () => HttpResponse.json(server.flyt)),
      http.put("/trygdeavtale-flyt/:behandlingID", async ({ request }) => {
        const { resultat } = (await request.json()) as { resultat: Record<string, unknown> };
        server.antallFlytoppdateringer += 1;
        server.flyt = flytEtterSvar(server.flyt, resultat);
        return HttpResponse.json(server.flyt);
      }),
      http.put("/trygdeavtale-flyt/:behandlingID/oppfrisk", () => HttpResponse.json(server.flyt)),
      http.get("/api/lovvalgsperioder/:behandlingID", () =>
        server.lesingFeiler
          ? HttpResponse.json({ message: "Noe gikk galt" }, { status: 500 })
          : HttpResponse.json(server.lovvalgsperioder),
      ),
      http.post("/api/lovvalgsperioder/:behandlingID", async ({ request }) => {
        const perioder = (await request.json()) as Record<string, unknown>[];
        if (server.lagringFeiler) return HttpResponse.json({ message: "Noe gikk galt" }, { status: 500 });
        server.pågåendeLagringer += 1;
        server.maksSamtidigeLagringer = Math.max(server.maksSamtidigeLagringer, server.pågåendeLagringer);
        if (server.holdLagringer) await new Promise<void>((slipp) => server.ventendeLagringer.push(slipp));
        server.pågåendeLagringer -= 1;
        server.lagringer.push(perioder);
        server.lovvalgsperioder = perioder.map((periode) => ({ ...periode, periodeID: "1002" }));
        return HttpResponse.json(perioder);
      }),
    );
  });

  afterEach(() => {
    server.holdLagringer = false;
    server.ventendeLagringer.forEach((slipp) => slipp());
  });

  it("viser trygdeavgiftssteget når flyten har det", async () => {
    renderStegvelger();

    expect(await screen.findByRole("button", { name: "Trygdeavgift" })).toBeInTheDocument();
  });

  it("lagrer lovvalgsperioden når tom endres i flyten", async () => {
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });

    await waitFor(() =>
      expect(server.lagringer).toEqual([
        [
          {
            fomDato: "2026-01-01",
            tomDato: "2026-06-30",
            lovvalgsbestemmelse: "UK_ART6_1",
            lovvalgsland: "NO",
            innvilgelsesResultat: "INNVILGET",
            trygdeDekning: "FULL_DEKNING_FTRL",
            medlemskapstype: "PLIKTIG",
            medlemskapsperiodeID: "77",
          },
        ],
      ]),
    );
  });

  it("leser lovvalgsperioden på nytt etter lagringen, så stegene får periodeID fra melosys-api", async () => {
    const { store } = renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });

    await waitFor(() => expect(store.getState().lovvalgsperioder.data[0].periodeID).toBe("1002"));
  });

  it("lagrer lovvalgsperioden når bestemmelsen endres", async () => {
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { bestemmelse: "UK_ART6_5" });

    await waitFor(() => expect(server.lagringer).toMatchObject([[{ lovvalgsbestemmelse: "UK_ART6_5" }]]));
  });

  it("lagrer lovvalgsperioden når tilleggsbestemmelsen endres", async () => {
    server.flyt.resultat = { ...server.flyt.resultat, bestemmelse: "CAN_ART6_2" };
    server.lovvalgsperioder = [{ ...LAGRET_LOVVALGSPERIODE, lovvalgsbestemmelse: "CAN_ART6_2" }];
    renderStegvelger({ lovvalgsperioder: { data: server.lovvalgsperioder, status: "OK" } });
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { tilleggsbestemmelse: "CAN_ART8" });

    await waitFor(() =>
      expect(server.lagringer).toMatchObject([[{ lovvalgsbestemmelse: "CAN_ART6_2", tilleggBestemmelse: "CAN_ART8" }]]),
    );
  });

  it("lagrer lovvalgsperioden når fom endres fra søknadsperioden og flyten hentes på nytt", async () => {
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });
    server.flyt.resultat = { ...server.flyt.resultat, lovvalgsperiodeFom: "2026-02-01" };

    await act(async () => falskeSteg.props.INNGANG.hentFlytOgOppdaterAktuelleSteg());

    await waitFor(() => expect(server.lagringer).toMatchObject([[{ fomDato: "2026-02-01" }]]));
  });

  it("lagrer lovvalgsperioden etter oppfrisking når perioden er endret", async () => {
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });
    server.flyt.resultat = { ...server.flyt.resultat, lovvalgsperiodeTom: "2026-06-30" };

    await act(async () => falskeSteg.props.INNGANG.oppfriskFlyt());

    await waitFor(() => expect(server.lagringer).toMatchObject([[{ tomDato: "2026-06-30" }]]));
  });

  it("lagrer ikke lovvalgsperioden når svaret ikke endrer perioden", async () => {
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { begrunnelseFritekst: "Begrunnelse" });
    await ventPåFlytsvar("BESTEMMELSE", { begrunnelseFritekst: "Begrunnelse" });
    await ventLitt();

    expect(server.lagringer).toEqual([]);
  });

  it("lagrer ikke lovvalgsperioden når flyten ikke har trygdeavgiftssteget", async () => {
    server.flyt = lagFlyt(["INNGANG", "AVKLAR_VIRKSOMHET", "BESTEMMELSE", "FAMILIE", "VEDTAK"]);
    renderStegvelger();
    await screen.findByRole("button", { name: "Bestemmelse" });

    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });
    await ventPåFlytsvar("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });
    await ventLitt();

    expect(server.lagringer).toEqual([]);
  });

  it("lagrer lovvalgsperioden når siden åpnes og flyten har en annen periode enn melosys-api", async () => {
    server.flyt.resultat = { ...server.flyt.resultat, lovvalgsperiodeTom: "2026-06-30" };

    renderStegvelger();

    await waitFor(() => expect(server.lagringer).toHaveLength(1));
    expect(server.lagringer[0]).toMatchObject([{ tomDato: "2026-06-30", medlemskapsperiodeID: "77" }]);
  });

  it("lagrer ikke lovvalgsperioden når behandlingen ikke er redigerbar", async () => {
    server.flyt.resultat = { ...server.flyt.resultat, lovvalgsperiodeTom: "2026-06-30" };

    renderStegvelger({ redigerbart: false });
    await screen.findByRole("button", { name: "Trygdeavgift" });
    await ventLitt();

    expect(server.lagringer).toEqual([]);
  });

  it("venter på lovvalgsperioden fra melosys-api før den sammenligner, så MEDL-koblingen blir med", async () => {
    server.flyt.resultat = { ...server.flyt.resultat, lovvalgsperiodeTom: "2026-06-30" };
    const { store } = renderStegvelger({ lovvalgsperioder: { data: [], status: "PENDING" } });
    await screen.findByRole("button", { name: "Trygdeavgift" });
    await ventLitt();
    expect(server.lagringer).toEqual([]);

    await act(async () => {
      await (store.dispatch as any)(lovvalgsperioderOperations.hent(BEHANDLING_ID));
    });

    await waitFor(() => expect(server.lagringer).toHaveLength(1));
    expect(server.lagringer[0]).toMatchObject([{ tomDato: "2026-06-30", medlemskapsperiodeID: "77" }]);
  });

  it("lagrer aldri to ganger samtidig, og den siste endringen blir lagret", async () => {
    server.holdLagringer = true;
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });
    await waitFor(() => expect(server.ventendeLagringer).toHaveLength(1));
    await svarIFlyten("BESTEMMELSE", { bestemmelse: "UK_ART6_5" });
    await ventPåFlytsvar("BESTEMMELSE", { bestemmelse: "UK_ART6_5" });

    await act(async () => server.ventendeLagringer.shift()?.());
    await waitFor(() => expect(server.ventendeLagringer).toHaveLength(1));
    await ventLitt();
    expect(server.pågåendeLagringer).toBe(1);

    server.holdLagringer = false;
    await act(async () => server.ventendeLagringer.shift()?.());
    await waitFor(() =>
      expect(server.lovvalgsperioder).toMatchObject([{ tomDato: "2026-06-30", lovvalgsbestemmelse: "UK_ART6_5" }]),
    );
    expect(server.maksSamtidigeLagringer).toBe(1);
  });

  it("viser en feilmelding når lagringen feiler, og prøver igjen ved neste svar i flyten", async () => {
    server.lagringFeiler = true;
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Det oppstod en feil ved lagring av lovvalgsperioden");

    server.lagringFeiler = false;
    await svarIFlyten("BESTEMMELSE", { begrunnelseFritekst: "Begrunnelse" });

    await waitFor(() => expect(server.lovvalgsperioder).toMatchObject([{ tomDato: "2026-06-30" }]));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("prøver igjen etter en feilet første lagring, når melosys-api ikke har en lovvalgsperiode ennå", async () => {
    server.lovvalgsperioder = [];
    server.lagringFeiler = true;
    renderStegvelger({ lovvalgsperioder: { data: [], status: "OK" } });
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    server.lagringFeiler = false;
    await svarIFlyten("BESTEMMELSE", { begrunnelseFritekst: "Begrunnelse" });

    await waitFor(() =>
      expect(server.lovvalgsperioder).toMatchObject([{ fomDato: "2026-01-01", tomDato: "2026-12-31" }]),
    );
  });

  it("viser feilmeldingen når lesingen etter lagringen feiler, og leser på nytt før neste lagring", async () => {
    server.lesingFeiler = true;
    renderStegvelger();
    await screen.findByRole("button", { name: "Trygdeavgift" });

    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-06-30" });
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    server.lesingFeiler = false;
    await svarIFlyten("BESTEMMELSE", { lovvalgsperiodeTom: "2026-05-31" });

    await waitFor(() => expect(server.lagringer).toHaveLength(2));
    expect(server.lagringer[1]).toMatchObject([{ tomDato: "2026-05-31", medlemskapsperiodeID: "77" }]);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  describe("status for trygdeavgiftssteget", () => {
    it("sender erTrygdeavgiftGyldig i resultatet når trygdeavgiftssteget er aktivt", async () => {
      renderStegvelger();
      await åpneSteg("Trygdeavgift");

      await rapporterTrygdeavgiftStatus(true);

      await waitFor(() =>
        expect(server.flyt.resultat).toMatchObject({ bestemmelse: "UK_ART6_1", erTrygdeavgiftGyldig: true }),
      );
    });

    it("sender ikke status fra trygdeavgiftssteget når et annet steg er aktivt", async () => {
      renderStegvelger();
      await screen.findByRole("button", { name: "Trygdeavgift" });

      await rapporterTrygdeavgiftStatus(true);
      await ventPåFlytoppdatering();

      expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBeUndefined();
    });

    it("sender ikke status når behandlingen ikke er redigerbar", async () => {
      renderStegvelger({ redigerbart: false });
      await åpneSteg("Trygdeavgift");

      await rapporterTrygdeavgiftStatus(true);
      await ventPåFlytoppdatering();

      expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBeUndefined();
    });

    it("sender den siste statusen når trygdeavgiftssteget blir aktivt, fordi skjermen bare rapporterer endringer", async () => {
      renderStegvelger();
      await screen.findByRole("button", { name: "Trygdeavgift" });
      await rapporterTrygdeavgiftStatus(true);

      await åpneSteg("Trygdeavgift");

      await waitFor(() => expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(true));
    });

    it("sender ikke en status som allerede er lagret i flyten", async () => {
      server.flyt.resultat = { ...server.flyt.resultat, erTrygdeavgiftGyldig: true };
      renderStegvelger();
      await screen.findByRole("button", { name: "Trygdeavgift" });
      await rapporterTrygdeavgiftStatus(true);

      await åpneSteg("Trygdeavgift");
      await ventPåFlytoppdatering();

      expect(server.antallFlytoppdateringer).toBe(0);
    });

    it("sender statusen igjen når melosys-trygdeavtale nullstiller den mens trygdeavgiftssteget er aktivt", async () => {
      renderStegvelger();
      await åpneSteg("Trygdeavgift");
      await rapporterTrygdeavgiftStatus(true);
      await waitFor(() => expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(true));

      // Et svar fra bestemmelsessteget som var på vei da saksbehandleren åpnet trygdeavgiftssteget.
      await svarIFlyten("BESTEMMELSE", { bestemmelse: "UK_ART6_5" });

      await waitFor(() =>
        expect(server.flyt.resultat).toMatchObject({ bestemmelse: "UK_ART6_5", erTrygdeavgiftGyldig: true }),
      );
    });
  });

  it("går til neste steg når trygdeavgiftssteget bekreftes", async () => {
    server.flyt = lagFlyt([...MED_TRYGDEAVGIFT, "FAMILIE"]);
    renderStegvelger();
    await åpneSteg("Trygdeavgift");

    await act(async () => falskeSteg.props.TRYGDEAVGIFT.bekreft());

    expect(falskeSteg.props.FAMILIE.aktivtSteg).toBe(true);
  });

  describe("når søknadsperioden eller landet er endret i inngangssteget (som i FTRL)", () => {
    const rapporterInngangErEndret = (erEndret: boolean) =>
      act(async () => falskeSteg.props.INNGANG.oppdaterInngangErEndret(erEndret));

    const stegILinjen = () =>
      screen
        .getAllByRole("button")
        .map((knapp) => knapp.textContent)
        .filter((tekst) => tekst !== "");

    it("viser bare inngangssteget til endringen er bekreftet", async () => {
      renderStegvelger();
      await screen.findByRole("button", { name: "Trygdeavgift" });

      await rapporterInngangErEndret(true);

      expect(stegILinjen()).toEqual(["Inngang"]);
      expect(document.getElementById("INNGANG")).not.toBeNull();
      expect(document.getElementById("BESTEMMELSE")).toBeNull();
      expect(document.getElementById("TRYGDEAVGIFT")).toBeNull();
    });

    it("viser alle stegene igjen når inngangssteget ikke lenger er endret", async () => {
      renderStegvelger();
      await screen.findByRole("button", { name: "Trygdeavgift" });
      await rapporterInngangErEndret(true);

      await rapporterInngangErEndret(false);

      expect(stegILinjen()).toEqual(["Inngang", "Virksomhet", "Bestemmelse", "Trygdeavgift"]);
      expect(document.getElementById("TRYGDEAVGIFT")).not.toBeNull();
    });
  });

  describe("«Bekreft og fortsett» i trygdeavgiftssteget", () => {
    it("er av til melosys-trygdeavtale har satt trygdeavgiftssteget til FERDIG", async () => {
      renderStegvelger();
      await åpneSteg("Trygdeavgift");
      expect(falskeSteg.props.TRYGDEAVGIFT.gyldigTrygdeavtaleSteg).toBe(false);

      await rapporterTrygdeavgiftStatus(true);

      await waitFor(() => expect(falskeSteg.props.TRYGDEAVGIFT.gyldigTrygdeavtaleSteg).toBe(true));
      expect(falskeSteg.props.FAMILIE).toBeDefined();
    });

    it("gjelder bare trygdeavgiftssteget", async () => {
      renderStegvelger();
      await screen.findByRole("button", { name: "Trygdeavgift" });

      expect(falskeSteg.props.BESTEMMELSE.gyldigTrygdeavtaleSteg).toBeUndefined();
    });
  });

  describe("melding i trygdeavgiftssteget for en behandling avsluttet før prodsetting", () => {
    const avsluttet = (dagerEtterProdsetting: number) => ({
      behandlingsstatus: { kode: "AVSLUTTET" },
      endretDato: FLYT_PRODUKSJON_DATO_FORSKUDDSFAKTURERING_AVTALELAND.clone()
        .add(dagerEtterProdsetting, "days")
        .toISOString(),
    });
    const FØR_PRODUKSJON = avsluttet(-1);
    const ETTER_PRODUKSJON = avsluttet(1);
    const MELDING = /Fastsetting av trygdeavgift var ikke mulig i Melosys/;

    it("viser bare en melding, uten trygdeavgiftsskjermen, når behandlingen ble avsluttet før prodsetting", async () => {
      renderStegvelger({ redigerbart: false, oppsummering: FØR_PRODUKSJON });

      await åpneSteg("Trygdeavgift");

      expect(screen.getByText(MELDING)).toBeInTheDocument();
      expect(falskeSteg.props.TRYGDEAVGIFT).toBeUndefined();
      expect(falskeSteg.props.BESTEMMELSE).toBeDefined();
    });

    it("viser trygdeavgiftsskjermen når behandlingen ble avsluttet etter prodsetting", async () => {
      renderStegvelger({ redigerbart: false, oppsummering: ETTER_PRODUKSJON });

      await åpneSteg("Trygdeavgift");

      expect(falskeSteg.props.TRYGDEAVGIFT.aktivtSteg).toBe(true);
      expect(screen.queryByText(MELDING)).not.toBeInTheDocument();
    });

    it("viser trygdeavgiftsskjermen når behandlingen er redigerbar", async () => {
      renderStegvelger({ redigerbart: true, oppsummering: FØR_PRODUKSJON });

      await åpneSteg("Trygdeavgift");

      expect(falskeSteg.props.TRYGDEAVGIFT.aktivtSteg).toBe(true);
      expect(screen.queryByText(MELDING)).not.toBeInTheDocument();
    });
  });

  describe("når lagringen av lovvalgsperioden feiler (som i FTRL)", () => {
    // En endret tilleggsbestemmelse nullstiller ikke statusen i melosys-trygdeavtale, så bare stegvelgeren kan sperre.
    const renderMedGyldigTrygdeavgift = async () => {
      server.flyt = lagFlyt([...MED_TRYGDEAVGIFT, "FAMILIE"], {
        ...STANDARD_RESULTAT,
        bestemmelse: "CAN_ART6_2",
        erTrygdeavgiftGyldig: true,
      });
      server.lovvalgsperioder = [{ ...LAGRET_LOVVALGSPERIODE, lovvalgsbestemmelse: "CAN_ART6_2" }];
      renderStegvelger({ lovvalgsperioder: { data: server.lovvalgsperioder, status: "OK" } });
      await screen.findByRole("button", { name: "Familie" });
      await rapporterTrygdeavgiftStatus(true);
    };

    it("sender erTrygdeavgiftGyldig: false, så melosys-trygdeavtale fjerner stegene etter, også fra et annet steg", async () => {
      await renderMedGyldigTrygdeavgift();
      server.lagringFeiler = true;

      await svarIFlyten("BESTEMMELSE", { tilleggsbestemmelse: "CAN_ART8" });
      await screen.findByRole("alert");
      expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(true);
      expect(falskeSteg.props.TRYGDEAVGIFT.gyldigTrygdeavtaleSteg).toBe(false);

      await waitFor(() => expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(false));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Familie" })).not.toBeInTheDocument());
      expect(falskeSteg.props.TRYGDEAVGIFT.gyldigTrygdeavtaleSteg).toBe(false);
    });

    it("sender den siste statusen fra skjermen igjen når en lagring virker mens trygdeavgiftssteget er aktivt", async () => {
      await renderMedGyldigTrygdeavgift();
      await åpneSteg("Trygdeavgift");
      server.lagringFeiler = true;
      await svarIFlyten("BESTEMMELSE", { tilleggsbestemmelse: "CAN_ART8" });
      await waitFor(() => expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(false));

      server.lagringFeiler = false;
      await act(async () => falskeSteg.props.INNGANG.hentFlytOgOppdaterAktuelleSteg());

      await waitFor(() => expect(server.lovvalgsperioder).toMatchObject([{ tilleggBestemmelse: "CAN_ART8" }]));
      await waitFor(() => expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(true));
      await waitFor(() => expect(falskeSteg.props.TRYGDEAVGIFT.gyldigTrygdeavtaleSteg).toBe(true));
    });

    it("holder steget ugyldig når et steg sender et svar rett etter feilen", async () => {
      await renderMedGyldigTrygdeavgift();
      server.lagringFeiler = true;
      await svarIFlyten("BESTEMMELSE", { tilleggsbestemmelse: "CAN_ART8" });
      await screen.findByRole("alert");

      await svarIFlyten("BESTEMMELSE", { begrunnelseFritekst: "Begrunnelse" });

      await waitFor(() =>
        expect(server.flyt.resultat).toMatchObject({ begrunnelseFritekst: "Begrunnelse", erTrygdeavgiftGyldig: false }),
      );
      await waitFor(() => expect(screen.queryByRole("button", { name: "Familie" })).not.toBeInTheDocument());
    });

    it("fjerner feilmeldingen når saksbehandleren setter verdien tilbake etter en feilet lagring", async () => {
      await renderMedGyldigTrygdeavgift();
      server.lagringFeiler = true;
      await svarIFlyten("BESTEMMELSE", { tilleggsbestemmelse: "CAN_ART8" });
      await waitFor(() => expect(server.flyt.resultat.erTrygdeavgiftGyldig).toBe(false));

      await svarIFlyten("BESTEMMELSE", { tilleggsbestemmelse: undefined });

      await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });
  });
});
