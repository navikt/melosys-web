import { Page } from "@playwright/test";
import { svarJson } from "./mockUtils";
import { mockOpprettSak } from "./opprettSakMock";
import data from "./journalforing.json" with { type: "json" };
import opprettSak from "./opprett-sak.json" with { type: "json" };

/**
 * Mocker journalføring av en journalpost for testpersonen. Bygger på mockOpprettSak for lovlige kombinasjoner,
 * navneoppslag og organisasjon.
 *
 * Brukeren har to saker: en avsluttet avtalelandsak (MEL-43) og en EU/EØS-sak med pågående behandling (MEL-9003).
 * Journalposten og sakene i journalforing.json er fanget fra lokal stack.
 *
 * Etter journalføring navigerer appen til forsiden, som får en tom oppgaveoversikt.
 */

export const JOURNALPOST_ID = data.journalpostID;
export const OPPGAVE_ID = data.oppgaveID;
export const AVSLUTTET_SAK = opprettSak.eksisterendeSak.saksnummer;
export const AKTIV_SAK = data.aktivSak.saksnummer;

export interface JournalforingKall {
  /** Siste del av pathen, f.eks. «opprett», «knytt», «nyvurdering» eller «sed» */
  endepunkt: string;
  body: unknown;
}

export interface JournalforingMock {
  url: string;
  /** Siste POST til /api/journalforing/<endepunkt>, eller null */
  journalfort: () => JournalforingKall | null;
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

interface Options {
  /** Journalposten er en SED mottatt via EESSI */
  sed?: boolean;
}

export async function mockJournalforing(page: Page, { sed = false }: Options = {}): Promise<JournalforingMock> {
  const base = await mockOpprettSak(page, { eksisterendeSak: true });
  const journalpost = sed ? { ...data.journalpost, ...data.sed } : data.journalpost;
  let journalfort: JournalforingKall | null = null;

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "GET" && pathname === `/api/journalforing/${JOURNALPOST_ID}`) {
        return svarJson(route, journalpost);
      }
      if (method === "GET" && pathname.startsWith(`/api/dokumenter/${JOURNALPOST_ID}/`)) {
        return route.fulfill({ status: 200, contentType: "application/pdf", body: "" });
      }
      if (method === "POST" && pathname === "/api/kontroll/adresse") {
        return svarJson(route, { kontrollfeilList: [] });
      }
      if (method === "POST" && pathname === "/api/fagsaker/sok") {
        return svarJson(route, [data.aktivSak, opprettSak.eksisterendeSak]);
      }
      if (method === "GET" && pathname.startsWith("/api/anmodningsperioder/")) {
        return svarJson(route, { anmodningsperioder: [] });
      }
      if (method === "GET" && /^\/api\/fagsaker\/[^/]+\/trygdeavgift\/oppsummering$/.test(pathname)) {
        return svarJson(route, { harBehandlingMedTrygdeavgift: false });
      }
      if (
        method === "GET" &&
        /^\/api\/saksbehandling\/[^/]+\/behandlingstyper\/kombinasjoner-for-knytt-sak\/$/.test(pathname)
      ) {
        return svarJson(route, opprettSak.knyttTilSak.behandlingstyper);
      }

      const journalforing = pathname.match(/^\/api\/journalforing\/(opprett|knytt|nyvurdering|sed)$/);
      if (method === "POST" && journalforing) {
        journalfort = { endepunkt: journalforing[1], body: request.postDataJSON() };
        return route.fulfill({ status: 204 });
      }

      return route.fallback();
    },
  );

  return {
    url: `/melosys/journalforing/${JOURNALPOST_ID}/${OPPGAVE_ID}`,
    journalfort: () => journalfort,
    ikkeMockedeKall: base.ikkeMockedeKall,
  };
}
