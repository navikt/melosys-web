import { Page } from "@playwright/test";
import fixture from "./eu-eos-arbeid-tjenesteperson-eller-fly.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Offentlig tjenesteperson/flyvende personell der virksomhet, lovvalgsperiode
 * (art. 11.3 a med tilleggsbestemmelse art. 11.5) og trygdeavgift (skattepliktig) er lagret, slik at vedtakssteget
 * kan åpnes direkte fra steglisten.
 *
 * Alle POST- og PUT-kall fanges i `lagredeKall` slik at testene kan verifisere payload.
 *
 * `legacyInnsyn` gir en avsluttet behandling, endret før FLYT_PRODUKSJON_DATO_EØS_11_3_B, der brukeren er
 * informert til `informertLand`. Da vises vedtakssteget med den gamle komponenten i innsynsmodus.
 */

export interface LagretKall {
  method: string;
  path: string;
  body: unknown;
}

export interface EuEosArbeidTjenestepersonEllerFlyMock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

export const MOTTAKERINSTITUSJON_SVERIGE = { id: "SE:FK", navn: "Försäkringskassan", landkode: "SE" };

interface Valg {
  legacyInnsyn?: { informertLand: string };
}

export async function mockEuEosArbeidTjenestepersonEllerFly(
  page: Page,
  { legacyInnsyn }: Valg = {},
): Promise<EuEosArbeidTjenestepersonEllerFlyMock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];

  if (legacyInnsyn) {
    const behandling = get[`/api/behandlinger/${behandlingID}`] as {
      redigerbart: boolean;
      oppsummering: { behandlingsstatus: unknown; behandlingsresultattype: unknown; endretDato: string };
    };
    behandling.redigerbart = false;
    behandling.oppsummering.behandlingsstatus = { kode: "AVSLUTTET", term: "Avsluttet" };
    behandling.oppsummering.behandlingsresultattype = {
      kode: "FASTSATT_LOVVALGSLAND",
      term: "Fastsatt lovvalgsland",
    };
    behandling.oppsummering.endretDato = "2025-06-01T10:00:00Z";
    get[`/api/avklartefakta/${behandlingID}`] = [
      ...(get[`/api/avklartefakta/${behandlingID}`] as unknown[]),
      {
        avklartefaktaKode: "INFORMERT_MYNDIGHET",
        referanse: "INFORMERT_MYNDIGHET",
        subjektID: legacyInnsyn.informertLand,
        fakta: ["TRUE"],
        begrunnelseKoder: [],
        begrunnelseFritekst: null,
      },
    ];
  }
  get["/api/oppgaver/oversikt"] = { journalforing: [], saksbehandling: [] };

  const speiles = [
    `/api/avklartefakta/${behandlingID}`,
    `/api/lovvalgsperioder/${behandlingID}`,
    `/api/anmodningsperioder/${behandlingID}`,
    `/api/utpekingsperioder/${behandlingID}`,
    `/api/behandlinger/${behandlingID}/tidligere-medlemsperioder`,
  ];
  const svarerMedLagret = [
    `/api/mottatteopplysninger/${behandlingID}`,
    `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`,
  ];

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const { pathname } = url;
      const method = request.method();

      if (method === "GET" && pathname === "/api/eessi/mottakerinstitusjoner/LA_BUC_05") {
        const landkoder = url.searchParams.getAll("landkoder");
        return svarJson(route, landkoder.includes("SE") ? [MOTTAKERINSTITUSJON_SVERIGE] : []);
      }

      if (method === "GET" && pathname in get) {
        return svarJson(route, get[pathname]);
      }

      if (method !== "POST" && method !== "PUT") {
        ikkeMockedeKall.push(`${method} ${pathname}`);
        return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
      }

      const body = request.postDataJSON() as unknown;
      lagredeKall.push({ method, path: pathname, body });

      // Inngangsvilkåret sendes ikke med, men backend beholder det
      if (pathname === `/api/vilkaar/${behandlingID}`) {
        const inngangsvilkaar = (get[pathname] as { vilkaar: string }[]).filter(
          (v) => v.vilkaar === "FO_883_2004_INNGANGSVILKAAR",
        );
        get[pathname] = [...inngangsvilkaar, ...(body as unknown[])];
        return svarJson(route, get[pathname]);
      }

      if (svarerMedLagret.includes(pathname)) {
        return svarJson(route, get[pathname]);
      }

      if (speiles.includes(pathname)) {
        get[pathname] = body;
        return svarJson(route, body);
      }

      if (pathname === "/api/kontroll/ferdigbehandling") {
        return svarJson(route, { kontrollfeilList: [] });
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
