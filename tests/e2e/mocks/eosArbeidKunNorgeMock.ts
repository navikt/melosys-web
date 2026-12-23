import { Page } from "@playwright/test";
import fixture from "./eu-eos-arbeid-kun-norge.json" with { type: "json" };
import trygdeavgiftFixture from "./eu-eos-arbeid-kun-norge-trygdeavgift.json" with { type: "json" };
import { EosBehandlingMock, mockEosBehandling } from "./eosBehandlingMock";
import { svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Arbeid kun i Norge (ordinær yrkesgruppe, én virksomhet) der Inngang,
 * Yrkessituasjon og Virksomhet er fullført. Svarene er hentet fra lokal melosys-api.
 *
 * Kall som lagrer lovvalgsperiode, beregner trygdeavgift, kontrollerer og fatter vedtak fanges i `postKall`
 * slik at testene kan verifisere payload.
 *
 * Med `forskuddsfakturering: true` er togglen melosys.arbeid-kun-norge.forskuddsfakturering på, og
 * trygdeavgiftsberegningen mockes (tom før `PUT`, deretter beregnet med 50 000 kr arbeidsinntekt per måned).
 */

export interface PostKall {
  path: string;
  body: unknown;
}

export interface EosArbeidKunNorgeMock extends EosBehandlingMock {
  postKall: PostKall[];
}

const FORSKUDDSFAKTURERING_TOGGLE = "melosys.arbeid-kun-norge.forskuddsfakturering";

export async function mockEosArbeidKunNorge(
  page: Page,
  { forskuddsfakturering = false }: { forskuddsfakturering?: boolean } = {},
): Promise<EosArbeidKunNorgeMock> {
  const behandlingFixture = structuredClone(fixture);
  behandlingFixture.get["/api/featuretoggle"][FORSKUDDSFAKTURERING_TOGGLE] = forskuddsfakturering;
  const base = await mockEosBehandling(page, behandlingFixture);
  const { behandlingID } = base;
  const postKall: PostKall[] = [];
  const beregningPath = `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`;
  let beregning: unknown = trygdeavgiftFixture.tom;

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      // Forsiden lastes etter at vedtaket er fattet
      if (request.method() === "GET" && pathname === "/api/oppgaver/oversikt") {
        return svarJson(route, { journalforing: [], saksbehandling: [] });
      }
      if (forskuddsfakturering && pathname === beregningPath) {
        if (request.method() === "PUT") {
          postKall.push({ path: pathname, body: request.postDataJSON() as Record<string, unknown> });
          beregning = trygdeavgiftFixture.beregnet;
        }
        return svarJson(route, beregning);
      }
      if (request.method() !== "POST") {
        return route.fallback();
      }
      const body = request.postDataJSON() as Record<string, unknown> | null;

      if (pathname === `/api/behandlinger/${behandlingID}/lovvalgsperioder`) {
        postKall.push({ path: pathname, body });
        return svarJson(route, [
          {
            innvilgelsesResultat: "INNVILGET",
            lovvalgsland: "NO",
            medlemskapsperiodeID: null,
            medlemskapstype: null,
            periodeID: "1",
            tilleggBestemmelse: null,
            trygdeDekning: "FULL_DEKNING_EOSFO",
            ...body,
          },
        ]);
      }

      // Periodesteget lagrer her. Basemocken speiler svaret.
      if (pathname === `/api/lovvalgsperioder/${behandlingID}`) {
        postKall.push({ path: pathname, body });
        return route.fallback();
      }

      // Autolagring av fritekst i vedtakssteget
      if (pathname === `/api/behandlinger/${behandlingID}/resultat/fritekst`) {
        postKall.push({ path: pathname, body });
        return svarJson(route, {});
      }

      if (pathname === "/api/kontroll/ferdigbehandling") {
        postKall.push({ path: pathname, body });
        return svarJson(route, { kontrollfeilList: [] });
      }

      if (pathname === `/api/saksflyt/vedtak/${behandlingID}/fatt`) {
        postKall.push({ path: pathname, body });
        return route.fulfill({ status: 204 });
      }

      return route.fallback();
    },
  );

  return { ...base, postKall };
}
