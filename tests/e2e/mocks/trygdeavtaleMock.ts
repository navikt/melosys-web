import { Page } from "@playwright/test";
import fixture from "./trygdeavtale.json" with { type: "json" };
import trygdeavgiftFixture from "./trygdeavtale-trygdeavgift.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker alle API-, GraphQL- og flyt-kall for en trygdeavtale-behandling (Avtaleland, Yrkesaktiv)
 * fra Inngang til og med Vedtak.
 *
 * Flyt-tjenesten (`/trygdeavtale-flyt/`) etterlignes med en forenklet versjon av logikken i melosys-trygdeavtale:
 * - Inngang er ferdig når periode og et land med støtte er lagret i mottatte opplysninger
 * - Virksomheter vises først etter at registeropplysninger er hentet
 * - Bestemmelser vises når vedtak er «Jeg vil innvilge søknaden», og steget er ferdig når bestemmelse er valgt
 * - Tilleggsbestemmelse vises for Canada når bestemmelsen er artikkel 6 nr. 2 eller artikkel 7
 * - Familie er ferdig når hvert familiemedlem er omfattet, eller ikke omfattet med begrunnelse.
 *   Begrunnelse og fritekst nullstilles for den som er omfattet.
 * - Vedtak er ferdig når lovvalgsperioden har en til-dato. Til-datoen følger søknadsperioden til Vedtak-steget finnes.
 *
 * Med `forskuddsfakturering: true` er togglen melosys.avtaleland.forskuddsfakturering på (MELOSYS-8397):
 * - Trygdeavgift kommer etter Bestemmelse, og er ferdig når `erTrygdeavgiftGyldig` er true. Familie og Vedtak finnes
 *   bare da. En endret periode eller bestemmelse nullstiller statusen.
 * - Til-datoen følger søknadsperioden til Bestemmelse-steget finnes
 * - melosys-web lagrer lovvalgsperioden med POST /api/lovvalgsperioder/{id}. Trygdeavgiftsberegningen er tom til den
 *   beregnes med PUT, deretter beregnet med 50 000 kr arbeidsinntekt per måned i 2026.
 */

export interface Familiemedlem {
  uuid: string;
  omfattet?: boolean | null;
  begrunnelseKode: string | null;
  begrunnelseFritekst: string | null;
}

export interface Resultat {
  virksomhet?: string | null;
  vedtak?: string | null;
  bestemmelse?: string | null;
  tilleggsbestemmelse?: string | null;
  barn?: Familiemedlem[];
  ektefelle?: Familiemedlem | null;
  lovvalgsperiodeFom?: string | null;
  lovvalgsperiodeTom?: string | null;
  innledningFritekst?: string | null;
  begrunnelseFritekst?: string | null;
  erTrygdeavgiftGyldig?: boolean;
  [felt: string]: unknown;
}

export interface Periode {
  fom: string | null;
  tom: string | null;
}

export interface MottatteOpplysningerRequest {
  data: { periode: Periode; soeknadsland: { landkoder: string[]; flereLandUkjentHvilke: boolean } };
}

export interface Kall {
  method: string;
  path: string;
  body: unknown;
}

export interface TrygdeavtaleMock {
  url: string;
  /** Alle kall til API-et og flyt-tjenesten, med body for kall som ikke er GET, i rekkefølge */
  kall: Kall[];
  /** Alle `resultat` sendt med PUT til flyt-tjenesten, i rekkefølge */
  flytLagringer: Resultat[];
  /** Alle lagringer av mottatte opplysninger, i rekkefølge */
  mottatteOpplysningerLagringer: MottatteOpplysningerRequest[];
  /** Alle lovvalgsperioder sendt med POST /api/lovvalgsperioder/{id}, i rekkefølge */
  lovvalgsperiodeLagringer: Record<string, unknown>[][];
  /** Antall ganger registeropplysninger er hentet på nytt */
  antallOppfriskninger: () => number;
  /** Body sendt ved «Fatt vedtak», eller undefined */
  fattetVedtak: () => Record<string, unknown> | undefined;
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

interface Options {
  /** Start med periode 01.01.2026–31.12.2026, arbeidsland Canada og hentede registeropplysninger */
  utfylt?: boolean;
  /** Lagret resultat i flyten ved oppstart */
  resultat?: Partial<Resultat>;
  /** To barn og en ektefelle i søknaden */
  familie?: boolean;
  /** Togglen melosys.avtaleland.forskuddsfakturering er på */
  forskuddsfakturering?: boolean;
}

const FORSKUDDSFAKTURERING_TOGGLE = "melosys.avtaleland.forskuddsfakturering";
const TILLEGGSBESTEMMELSE_FOR = ["CAN_ART6_2", "CAN_ART7"];
const PERIODEFELTER = ["lovvalgsperiodeFom", "lovvalgsperiodeTom", "bestemmelse"] as const;

const erFamiliemedlemGyldig = (valg: { uuid: string } | null, medlem: Familiemedlem | null | undefined) => {
  if (!valg && !medlem) return true;
  if (!valg || !medlem || valg.uuid !== medlem.uuid) return false;
  if (medlem.omfattet === true) {
    medlem.begrunnelseKode = null;
    medlem.begrunnelseFritekst = null;
    return true;
  }
  return medlem.omfattet === false && Boolean(medlem.begrunnelseKode);
};

export async function mockTrygdeavtale(
  page: Page,
  { utfylt = false, resultat = {}, familie = false, forskuddsfakturering = false }: Options = {},
): Promise<TrygdeavtaleMock> {
  const { saksnummer, behandlingID, graphql, behandling, flyt, muligeMottakere } = fixture;
  const { barnValg, ektefelleValg } = familie ? flyt.familie : { barnValg: [], ektefelleValg: null };
  const getResponser: Record<string, unknown> = structuredClone(fixture.get);
  (getResponser["/api/featuretoggle"] as Record<string, boolean>)[FORSKUDDSFAKTURERING_TOGGLE] = forskuddsfakturering;
  const lovvalgsperioderPath = `/api/lovvalgsperioder/${behandlingID}`;
  const beregningPath = `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`;
  const mottatteOpplysningerPath = `/api/mottatteopplysninger/${behandlingID}`;
  const mottatteOpplysninger = getResponser[mottatteOpplysningerPath] as MottatteOpplysningerRequest;
  const flytPath = `/trygdeavtale-flyt/${behandlingID}`;

  let registeropplysningerHentet = utfylt;
  let antallOppfriskninger = 0;
  if (utfylt) {
    mottatteOpplysninger.data.periode = { fom: "2026-01-01", tom: "2026-12-31" };
    mottatteOpplysninger.data.soeknadsland = { landkoder: ["CA"], flereLandUkjentHvilke: false };
  }
  let lagretResultat: Resultat = structuredClone({ ...flyt.resultat, ...resultat });

  const flytLagringer: Resultat[] = [];
  const mottatteOpplysningerLagringer: MottatteOpplysningerRequest[] = [];
  const lovvalgsperiodeLagringer: Record<string, unknown>[][] = [];
  const ikkeMockedeKall: string[] = [];
  const kall: Kall[] = [];
  let fattetVedtak: Record<string, unknown> | undefined;
  let beregning: unknown = trygdeavgiftFixture.tom;

  const lagFlyt = () => {
    const { periode, soeknadsland } = mottatteOpplysninger.data;
    const landkode = soeknadsland.landkoder[0];
    const land = [...flyt.data.landValg, ...flyt.data.landValgUtenStøtte].find(({ kode }) => kode === landkode);
    const inngangFerdig = Boolean(periode.fom) && flyt.data.landValg.some(({ kode }) => kode === landkode);
    const virksomhetFerdig = inngangFerdig && Boolean(lagretResultat.virksomhet);
    const erInnvilgelse = lagretResultat.vedtak === "JA_FATTE_VEDTAK";
    // Med forskuddsfakturering krever Bestemmelse også en til-dato.
    const bestemmelseFerdig =
      virksomhetFerdig &&
      erInnvilgelse &&
      Boolean(lagretResultat.bestemmelse) &&
      (!forskuddsfakturering || Boolean(lagretResultat.lovvalgsperiodeTom ?? periode.tom));
    const trygdeavgiftFerdig = !forskuddsfakturering || (bestemmelseFerdig && !!lagretResultat.erTrygdeavgiftGyldig);
    const familieFerdig =
      bestemmelseFerdig &&
      trygdeavgiftFerdig &&
      erFamiliemedlemGyldig(ektefelleValg, lagretResultat.ektefelle) &&
      barnValg.every((valg) =>
        erFamiliemedlemGyldig(
          valg,
          lagretResultat.barn?.find(({ uuid }) => uuid === valg.uuid),
        ),
      );
    // Til-datoen følger søknadsperioden til steget med perioden finnes: Bestemmelse med togglen på, ellers Vedtak.
    const periodeStegFinnes = forskuddsfakturering ? virksomhetFerdig : familieFerdig;
    const lovvalgsperiodeTom = periodeStegFinnes ? (lagretResultat.lovvalgsperiodeTom ?? periode.tom) : periode.tom;
    const status = (ferdig: boolean) => (ferdig ? "FERDIG" : "IKKE_FERDIG");

    const steg = [{ navn: "INNGANG", status: status(inngangFerdig), nummer: 0 }];
    const leggTil = (navn: string, ferdig: boolean) => steg.push({ navn, status: status(ferdig), nummer: steg.length });
    if (inngangFerdig) leggTil("AVKLAR_VIRKSOMHET", virksomhetFerdig);
    if (virksomhetFerdig) leggTil("BESTEMMELSE", bestemmelseFerdig);
    if (forskuddsfakturering && bestemmelseFerdig) leggTil("TRYGDEAVGIFT", trygdeavgiftFerdig);
    if (bestemmelseFerdig && trygdeavgiftFerdig) leggTil("FAMILIE", familieFerdig);
    if (familieFerdig) leggTil("VEDTAK", Boolean(lovvalgsperiodeTom));

    return {
      steg,
      resultat: { ...lagretResultat, lovvalgsperiodeFom: periode.fom, lovvalgsperiodeTom },
      data: {
        ...flyt.data,
        periodeFom: periode.fom,
        periodeTom: periode.tom,
        soeknadsland: land ?? null,
        virksomheter: registeropplysningerHentet ? flyt.virksomheter : [],
        bestemmelseValg: erInnvilgelse ? flyt.bestemmelseValg : [],
        tilleggsbestemmelseValg:
          landkode === "CA" && TILLEGGSBESTEMMELSE_FOR.includes(lagretResultat.bestemmelse ?? "")
            ? flyt.tilleggsbestemmelseValg
            : null,
        barnValg,
        ektefelleValg,
      },
    };
  };

  await page.route(
    (url) => url.pathname.startsWith("/api/") || url.pathname.startsWith("/trygdeavtale-flyt/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();
      kall.push({ method, path: pathname, body: method === "GET" ? undefined : request.postDataJSON() });

      if (pathname === flytPath && method === "GET") {
        return svarJson(route, lagFlyt());
      }

      if (pathname === flytPath && method === "PUT") {
        const { resultat: lagring } = request.postDataJSON() as { resultat: Resultat };
        flytLagringer.push(lagring);
        const forrige = lagFlyt().resultat;
        const periodeErEndret = PERIODEFELTER.some((felt) => (lagring[felt] ?? null) !== (forrige[felt] ?? null));
        lagretResultat = structuredClone(
          forskuddsfakturering && periodeErEndret ? { ...lagring, erTrygdeavgiftGyldig: false } : lagring,
        );
        return svarJson(route, lagFlyt());
      }

      if (forskuddsfakturering && method === "POST" && pathname === lovvalgsperioderPath) {
        const perioder = request.postDataJSON() as Record<string, unknown>[];
        lovvalgsperiodeLagringer.push(perioder);
        getResponser[lovvalgsperioderPath] = perioder.map((periode) => ({ ...periode, periodeID: "1" }));
        return svarJson(route, perioder);
      }

      if (forskuddsfakturering && method === "GET" && pathname === beregningPath) {
        return svarJson(route, beregning);
      }

      if (forskuddsfakturering && method === "PUT" && pathname === beregningPath) {
        beregning = trygdeavgiftFixture.beregnet;
        return svarJson(route, beregning);
      }

      if (pathname === `${flytPath}/oppfrisk` && method === "PUT") {
        return svarJson(route, lagFlyt());
      }

      if (method === "GET" && pathname === `/api/saksopplysninger/oppfriskning/${behandlingID}`) {
        registeropplysningerHentet = true;
        antallOppfriskninger++;
        return route.fulfill({ status: 204 });
      }

      if (method === "GET" && pathname === `/api/behandlinger/${behandlingID}`) {
        return svarJson(route, registeropplysningerHentet ? behandling.etterOppfrisk : behandling.førOppfrisk);
      }

      if (method === "GET" && pathname in getResponser) {
        return svarJson(route, getResponser[pathname]);
      }

      if (method === "POST" && pathname === mottatteOpplysningerPath) {
        const lagring = request.postDataJSON() as MottatteOpplysningerRequest;
        mottatteOpplysningerLagringer.push(lagring);
        mottatteOpplysninger.data = lagring.data;
        return svarJson(route, mottatteOpplysninger);
      }

      if (method === "POST" && pathname === "/api/kontroll/ferdigbehandling") {
        return svarJson(route, { kontrollfeilList: [] });
      }

      if (method === "POST" && pathname === `/api/dokumenter/v2/mulige-mottakere/${behandlingID}`) {
        return svarJson(route, muligeMottakere);
      }

      if (method === "POST" && pathname === `/api/saksflyt/vedtak/${behandlingID}/fatt`) {
        fattetVedtak = request.postDataJSON();
        return route.fulfill({ status: 204 });
      }

      ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    url: `/melosys/TRYGDEAVTALE/saksbehandling/${saksnummer}?behandlingID=${behandlingID}`,
    kall,
    flytLagringer,
    mottatteOpplysningerLagringer,
    lovvalgsperiodeLagringer,
    antallOppfriskninger: () => antallOppfriskninger,
    fattetVedtak: () => fattetVedtak,
    ikkeMockedeKall,
  };
}
