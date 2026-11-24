import { Page } from "@playwright/test";
import fixture from "./eu-eos-anmodning-unntak-svar.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Utsendt arbeidstaker / skip / direkte til artikkel 16 der A001 er sendt og
 * svaret (A011/A002) er mottatt, slik at «Vedtak unntaksbestemmelse» kan åpnes direkte fra steglisten.
 *
 * `svarType` overstyrer svaret på anmodningen. Med `opphørtArbeidsgiver` svarer kontrollen med
 * OPPHØRT_ARBEIDSGIVER, med mindre kontrollen er bedt om å ignorere den.
 *
 * Alle POST- og PUT-kall fanges i `lagredeKall` slik at testene kan verifisere payload.
 */

export const OPPHØRT_ARBEIDSGIVER = "OPPHØRT_ARBEIDSGIVER";

export interface LagretKall {
  method: string;
  path: string;
  body: unknown;
}

export interface EuEosAnmodningUnntakSvarMock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

interface Valg {
  svarType?: "INNVILGELSE" | "DELVIS_INNVILGELSE" | "AVSLAG";
  opphørtArbeidsgiver?: boolean;
}

export async function mockEuEosAnmodningUnntakSvar(
  page: Page,
  { svarType = "INNVILGELSE", opphørtArbeidsgiver = false }: Valg = {},
): Promise<EuEosAnmodningUnntakSvarMock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];

  const svarPath = "/api/anmodningsperioder/12/svar";
  get[svarPath] = { ...(get[svarPath] as object), anmodningsperiodeSvarType: svarType };
  get["/api/oppgaver/oversikt"] = { journalforing: [], saksbehandling: [] };

  const speiles = [svarPath, `/api/lovvalgsperioder/${behandlingID}`];
  const svarerMedLagret = [`/api/mottatteopplysninger/${behandlingID}`];

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "GET" && pathname in get) {
        return svarJson(route, get[pathname]);
      }

      if (method !== "POST" && method !== "PUT") {
        ikkeMockedeKall.push(`${method} ${pathname}`);
        return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
      }

      const body = request.postDataJSON() as unknown;
      lagredeKall.push({ method, path: pathname, body });

      if (svarerMedLagret.includes(pathname)) {
        return svarJson(route, get[pathname]);
      }

      if (speiles.includes(pathname)) {
        get[pathname] = body;
        return svarJson(route, body);
      }

      if (pathname === "/api/kontroll/ferdigbehandling") {
        const ignoreres = (body as { kontrollerSomSkalIgnoreres?: string[] }).kontrollerSomSkalIgnoreres ?? [];
        const kontrollfeilList =
          opphørtArbeidsgiver && !ignoreres.includes(OPPHØRT_ARBEIDSGIVER)
            ? [{ kode: OPPHØRT_ARBEIDSGIVER, felter: [], type: "FEIL" }]
            : [];
        return svarJson(route, { kontrollfeilList });
      }

      if (pathname === `/api/saksflyt/vedtak/${behandlingID}/fatt`) {
        return route.fulfill({ status: 204 });
      }

      ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    behandlingID,
    url: `/melosys/EU_EOS/saksbehandling/${saksnummer}?behandlingID=${behandlingID}`,
    lagredeKall,
    ikkeMockedeKall,
  };
}
