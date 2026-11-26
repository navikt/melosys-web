import { Page } from "@playwright/test";
import fixture from "./eu-eos-utsendt-arbeidstaker.json" with { type: "json" };
import { EosBehandlingMock, mockEosBehandling } from "./eosBehandlingMock";
import { svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Utsendt arbeidstaker der alle steg frem til «Vurdering arbeidstaker» er fullført,
 * slik at avslag etter art. 12.1 og 16.1 fører til steget «Avslag».
 *
 * Med `nyVurdering: true` er behandlingen en ny vurdering, og steget viser «Oppgi grunn for nytt vedtak».
 * Som i backend er behandlingsresultatet kopiert uten vedtakstype.
 *
 * Kontroll og fatt vedtak fanges i `postKall` slik at testene kan verifisere payload.
 */

export interface PostKall {
  path: string;
  body: unknown;
}

export interface EuEosAvslagMock extends EosBehandlingMock {
  postKall: PostKall[];
}

export async function mockEuEosAvslag(
  page: Page,
  { nyVurdering = false }: { nyVurdering?: boolean } = {},
): Promise<EuEosAvslagMock> {
  const behandlingFixture = structuredClone(fixture);
  const { behandlingID } = behandlingFixture;

  if (nyVurdering) {
    behandlingFixture.get["/api/behandlinger/9001"].oppsummering.behandlingstype = {
      kode: "NY_VURDERING",
      term: "Ny vurdering",
    };
  }

  const base = await mockEosBehandling(page, behandlingFixture);
  const postKall: PostKall[] = [];

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());

      // Forsiden lastes etter at vedtaket er fattet
      if (request.method() === "GET" && pathname === "/api/oppgaver/oversikt") {
        return svarJson(route, { journalforing: [], saksbehandling: [] });
      }
      if (request.method() !== "POST") {
        return route.fallback();
      }

      if (pathname === "/api/kontroll/ferdigbehandling") {
        postKall.push({ path: pathname, body: request.postDataJSON() });
        return svarJson(route, { kontrollfeilList: [] });
      }

      if (pathname === `/api/saksflyt/vedtak/${behandlingID}/fatt`) {
        postKall.push({ path: pathname, body: request.postDataJSON() });
        return route.fulfill({ status: 204 });
      }

      return route.fallback();
    },
  );

  return { ...base, postKall };
}
