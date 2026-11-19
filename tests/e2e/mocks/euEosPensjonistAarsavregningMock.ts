import { Page } from "@playwright/test";
import fixture from "./eu-eos-pensjonist-aarsavregning.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en årsavregning for 2025 for EU/EØS pensjonist (sakstema TRYGDEAVGIFT) uten tidligere grunnlag og uten
 * lagrede perioder der Norge dekker helseutgifter. Togglen `melosys.arsavregning.eos_pensjonist` er av, siden
 * gjennomføringen blokkeres når den er på.
 *
 * Alle POST- og PUT-kall fanges i `lagredeKall` slik at testene kan verifisere payload.
 */

export interface LagretKall {
  method: string;
  path: string;
  body: unknown;
}

export interface EuEosPensjonistAarsavregningMock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export async function mockEuEosPensjonistAarsavregning(page: Page): Promise<EuEosPensjonistAarsavregningMock> {
  const { saksnummer, behandlingID, graphql, fagsakSok } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];
  const helseutgiftDekkesPerioder = `/api/behandlinger/${behandlingID}/helseutgift-dekkes-perioder`;
  let nesteID = 1;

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

      if (method === "POST" && pathname === "/api/fagsaker/sok") {
        return svarJson(route, fagsakSok);
      }

      lagredeKall.push({ method, path: pathname, body });

      if (method === "POST" && pathname === helseutgiftDekkesPerioder) {
        const periode = { id: nesteID++, ...(body as object) };
        get[pathname] = [...(get[pathname] as unknown[]), periode];
        return svarJson(route, periode);
      }

      ikkeMockedeKall.push(`${method} ${pathname}`);
      return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
    },
  );

  await mockGraphql(page, graphql, ikkeMockedeKall);

  return {
    behandlingID,
    url: `/melosys/EU_EOS/aarsavregning/${saksnummer}?behandlingID=${behandlingID}`,
    lagredeKall,
    ikkeMockedeKall,
  };
}
