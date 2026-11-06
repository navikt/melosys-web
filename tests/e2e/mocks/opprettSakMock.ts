import { Page } from "@playwright/test";
import { mockGraphql, svarJson } from "./mockUtils";
import data from "./opprett-sak.json" with { type: "json" };

/**
 * Mocker alle API- og GraphQL-kall for «Opprett ny sak/behandling», med lovlige kombinasjoner for
 * EU/EØS-land og Medlemskap og lovvalg. Brukeren har ingen saker fra før, med mindre `eksisterendeSak` er satt.
 * Virksomheten har ingen saker.
 *
 * Svarene i opprett-sak.json er fanget fra lokal stack.
 *
 * Etter opprettelse navigerer appen til forsiden, som får en tom oppgaveoversikt.
 */

export const BRUKER_ID = "30856910039";
export const ORGNR = data.organisasjon.orgnr;
export const SAKSNUMMER = data.eksisterendeSak.saksnummer;

export interface OpprettBehandlingRequest {
  behandlingstema: string;
  behandlingstype: string;
  skalTilordnes: boolean;
  mottaksdato: string;
  behandlingsaarsakType: string;
  behandlingsaarsakFritekst?: string;
}

export interface OpprettSakRequest extends OpprettBehandlingRequest {
  hovedpart: string;
  brukerID: string | null;
  virksomhetOrgnr: string | null;
  sakstype: string;
  sakstema: string;
  soknadDto: {
    periode: { fom: string | null; tom: string | null };
    land: { landkoder: string[]; flereLandUkjentHvilke: boolean };
  };
}

export interface OpprettSakMock {
  url: string;
  /** Request-body fra siste «Opprett ny behandling» på ny sak, eller null hvis saken ikke er opprettet */
  opprettetSak: () => OpprettSakRequest | null;
  /** Saksnummer og request-body fra siste ny behandling på eksisterende sak, eller null */
  opprettetBehandling: () => { saksnummer: string; body: OpprettBehandlingRequest } | null;
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

interface Options {
  /** Brukeren har en avsluttet avtalelandsak (MEL-43) */
  eksisterendeSak?: boolean;
}

const GET_RESPONSER: Record<string, unknown> = {
  "/api/featuretoggle": {},
  "/api/kodeverk/nav-felles/LANDKODER_ISO2": [],
  "/api/oppgaver/oversikt": { journalforing: [], saksbehandling: [] },
  "/api/saksbehandling/sakstyper/hent-lovlige-kombinasjoner/": [
    { kode: "EU_EOS", term: "EU/EØS-land" },
    { kode: "TRYGDEAVTALE", term: "Avtaleland" },
    { kode: "FTRL", term: "Utenfor avtaleland" },
  ],
  "/api/saksbehandling/sakstemaer/hent-lovlige-kombinasjoner/": [
    { kode: "MEDLEMSKAP_LOVVALG", term: "Medlemskap og lovvalg" },
    { kode: "UNNTAK", term: "Unntak" },
    { kode: "TRYGDEAVGIFT", term: "Trygdeavgift" },
  ],
  "/api/saksbehandling/behandlingstemaer/hent-lovlige-kombinasjoner/": [
    { kode: "UTSENDT_ARBEIDSTAKER", term: "Utsendt arbeidstaker / skip / direkte til artikkel 16" },
    { kode: "ARBEID_FLERE_LAND", term: "Arbeid og/eller selvstendig virksomhet i flere land" },
  ],
  "/api/saksbehandling/behandlingstyper/kombinasjoner-for-ny-sak/": [
    { kode: "FØRSTEGANG", term: "Førstegangsbehandling" },
    { kode: "KLAGE", term: "Klage" },
  ],
  "/api/saksbehandling/behandlingsaarsaktyper/hent-lovlige-kombinasjoner/": data.behandlingsaarsaktyper,
  [`/api/organisasjoner/${ORGNR}`]: data.organisasjon,
  [`/api/saksbehandling/${SAKSNUMMER}/behandlingstyper/kombinasjoner-for-knytt-sak/`]:
    data.knyttTilSak.behandlingstyper,
  [`/api/fagsaker/${SAKSNUMMER}/trygdeavgift/oppsummering`]: data.knyttTilSak.trygdeavgiftOppsummering,
  "/api/anmodningsperioder/123": data.knyttTilSak.anmodningsperioder,
};

/** Svar som avhenger av query-parametere. Faller tilbake til GET_RESPONSER. */
const getSvar = (pathname: string, params: URLSearchParams): unknown => {
  const virksomhet = params.get("hovedpart") === "VIRKSOMHET";
  if (pathname === "/api/saksbehandling/behandlingstemaer/hent-lovlige-kombinasjoner/") {
    if (params.get("sakstype") === "TRYGDEAVTALE") return data.knyttTilSak.behandlingstemaer;
    if (virksomhet) return data.virksomhet.behandlingstemaer;
  }
  if (pathname === "/api/saksbehandling/behandlingstyper/kombinasjoner-for-ny-sak/" && virksomhet) {
    return data.virksomhet.behandlingstyper;
  }
  return GET_RESPONSER[pathname];
};

const GRAPHQL_RESPONSER: Record<string, unknown> = {
  hentNavn: {
    data: {
      hentPersonopplysninger: {
        navn: { fornavn: "KARAFFEL", mellomnavn: null, etternavn: "TRIVIELL", __typename: "Navn" },
        __typename: "Personopplysninger",
      },
    },
  },
};

export async function mockOpprettSak(page: Page, { eksisterendeSak = false }: Options = {}): Promise<OpprettSakMock> {
  const ikkeMockedeKall: string[] = [];
  let opprettetSak: OpprettSakRequest | null = null;
  let opprettetBehandling: { saksnummer: string; body: OpprettBehandlingRequest } | null = null;

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname, searchParams } = new URL(request.url());
      const method = request.method();

      const svar = method === "GET" ? getSvar(pathname, searchParams) : undefined;
      if (svar !== undefined) {
        return svarJson(route, svar);
      }

      if (method === "POST" && pathname === "/api/fagsaker/sok") {
        const { ident } = request.postDataJSON() as { ident: string | null };
        return svarJson(route, eksisterendeSak && ident === BRUKER_ID ? [data.eksisterendeSak] : []);
      }

      const nyBehandling = pathname.match(/^\/api\/fagsaker\/([^/]+)\/behandlinger$/);
      if (method === "POST" && nyBehandling) {
        opprettetBehandling = {
          saksnummer: nyBehandling[1],
          body: request.postDataJSON() as OpprettBehandlingRequest,
        };
        return route.fulfill({ status: 204 });
      }

      if (method === "POST" && pathname === "/api/fagsaker") {
        opprettetSak = request.postDataJSON() as OpprettSakRequest;
        return route.fulfill({ status: 204 });
      }

      ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, GRAPHQL_RESPONSER, ikkeMockedeKall);

  return {
    url: "/melosys/opprettnysak",
    opprettetSak: () => opprettetSak,
    opprettetBehandling: () => opprettetBehandling,
    ikkeMockedeKall,
  };
}
