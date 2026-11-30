import { Page } from "@playwright/test";
import fixture from "./eu-eos-arbeid-flere-land.json" with { type: "json" };
import trygdeavgiftFixture from "./eu-eos-artikkel13-trygdeavgift.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Arbeid i flere land der bosted, virksomhet, arbeidsland og yrkesaktivitet
 * (ordinær arbeidstaker) er avklart, og søknadsland er Norge og Sverige. Resten av flyten fylles ut i testen.
 *
 * Alle POST- og PUT-kall fanges i `lagredeKall` slik at testene kan verifisere payload.
 * Lagrede avklartefakta, lovvalgsperioder og vilkår speiles tilbake på senere GET-kall.
 *
 * `forskuddsfakturering` styrer togglen melosys.artikkel_13.forskuddsfakturering.
 * `ekstraAvklartefakta` legger til eller erstatter avklaringer, f.eks. for å gi utpek land.
 * `innsynMedVedtak` gir en ikke-redigerbar behandling med fattet vedtak og lagret lovvalgsperiode.
 * `mottakerinstitusjoner` gir institusjonene per landkode (andre land har ingen).
 * `nyVurdering` gjør behandlingen til en ny vurdering.
 */

export interface LagretKall {
  method: string;
  path: string;
  body: unknown;
}

export interface EuEosArtikkel13Mock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

const TOGGLE = "melosys.artikkel_13.forskuddsfakturering";

export const avklartfakta = (referanse: string, fakta: string, subjektID: string | null = null) => ({
  referanse,
  avklartefaktaKode: referanse,
  subjektID,
  fakta: [fakta],
  begrunnelseKoder: [],
  begrunnelseFritekst: null,
});

const AVKLARTEFAKTA = [
  avklartfakta("BOSTEDSLAND", "NO"),
  avklartfakta("VIRKSOMHET", "TRUE", "999999999"),
  avklartfakta("ARBEID_UTFORES_I_OPPGITT_LAND", "TRUE"),
  avklartfakta("YRKESAKTIVITET", "ORDINAER_ARBEIDSTAKER"),
];

interface Valg {
  forskuddsfakturering: boolean;
  ekstraAvklartefakta?: ReturnType<typeof avklartfakta>[];
  innsynMedVedtak?: { lovvalgsperioder: unknown[] };
  mottakerinstitusjoner?: Record<string, { id: string; navn: string }[]>;
  nyVurdering?: boolean;
}

export async function mockEuEosArtikkel13(
  page: Page,
  { forskuddsfakturering, ekstraAvklartefakta = [], innsynMedVedtak, mottakerinstitusjoner = {}, nyVurdering }: Valg,
): Promise<EuEosArtikkel13Mock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];

  (get["/api/featuretoggle"] as Record<string, boolean>)[TOGGLE] = forskuddsfakturering;
  (get[`/api/mottatteopplysninger/${behandlingID}`] as { data: { soeknadsland: unknown } }).data.soeknadsland = {
    landkoder: ["NO", "SE"],
    flereLandUkjentHvilke: false,
  };
  const overstyrt = new Set(ekstraAvklartefakta.map((fakta) => fakta.referanse));
  get[`/api/avklartefakta/${behandlingID}`] = [
    ...AVKLARTEFAKTA.filter((fakta) => !overstyrt.has(fakta.referanse)),
    ...ekstraAvklartefakta,
  ];
  if (nyVurdering) {
    (
      get[`/api/behandlinger/${behandlingID}`] as { oppsummering: { behandlingstype: unknown } }
    ).oppsummering.behandlingstype = { kode: "NY_VURDERING", term: "Ny vurdering" };
  }
  if (innsynMedVedtak) {
    const behandling = get[`/api/behandlinger/${behandlingID}`] as {
      redigerbart: boolean;
      oppsummering: { behandlingsstatus: unknown; behandlingsresultattype: unknown };
    };
    behandling.redigerbart = false;
    behandling.oppsummering.behandlingsstatus = {
      kode: "MIDLERTIDIG_LOVVALGSBESLUTNING",
      term: "Midlertidig lovvalgsbeslutning",
    };
    behandling.oppsummering.behandlingsresultattype = {
      kode: "FORELOEPIG_FASTSATT_LOVVALGSLAND",
      term: "Foreløpig fastsatt lovvalgsland",
    };
    get[`/api/lovvalgsperioder/${behandlingID}`] = innsynMedVedtak.lovvalgsperioder;
  }
  get[`/api/behandlinger/${behandlingID}/trygdeavgift/beregning`] = trygdeavgiftFixture.tom;
  get["/api/oppgaver/oversikt"] = { journalforing: [], saksbehandling: [] };

  const speiles = [
    `/api/avklartefakta/${behandlingID}`,
    `/api/lovvalgsperioder/${behandlingID}`,
    `/api/anmodningsperioder/${behandlingID}`,
    `/api/utpekingsperioder/${behandlingID}`,
    `/api/mottatteopplysninger/${behandlingID}`,
    `/api/behandlinger/${behandlingID}/tidligere-medlemsperioder`,
  ];

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const method = request.method();

      if (method === "GET" && pathname in get) {
        return svarJson(route, get[pathname]);
      }

      if (method === "GET" && pathname === `/api/saksopplysninger/oppfriskning/${behandlingID}`) {
        return route.fulfill({ status: 204 });
      }

      if (method === "GET" && pathname.startsWith("/api/eessi/mottakerinstitusjoner/")) {
        const landkoder = new URL(request.url()).searchParams.get("landkoder")?.split(",") ?? [];
        return svarJson(
          route,
          landkoder.flatMap((landkode) => mottakerinstitusjoner[landkode] ?? []),
        );
      }

      if (method !== "POST" && method !== "PUT") {
        ikkeMockedeKall.push(`${method} ${pathname}`);
        return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
      }

      const body = request.postDataJSON() as unknown;
      lagredeKall.push({ method, path: pathname, body });

      if (pathname === `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`) {
        get[pathname] = trygdeavgiftFixture.beregnet;
        return svarJson(route, trygdeavgiftFixture.beregnet);
      }

      // Inngangsvilkåret sendes ikke med, men backend beholder det
      if (pathname === `/api/vilkaar/${behandlingID}`) {
        const inngangsvilkaar = (get[pathname] as { vilkaar: string }[]).filter(
          (v) => v.vilkaar === "FO_883_2004_INNGANGSVILKAAR",
        );
        get[pathname] = [...inngangsvilkaar, ...(body as unknown[])];
        return svarJson(route, get[pathname]);
      }

      if (pathname === `/api/mottatteopplysninger/${behandlingID}`) {
        return svarJson(route, get[pathname]);
      }

      if (speiles.includes(pathname)) {
        get[pathname] = body;
        return svarJson(route, body);
      }

      if (pathname === "/api/kontroll/ferdigbehandling") {
        return svarJson(route, { kontrollfeilList: [] });
      }

      if (
        pathname === `/api/saksflyt/vedtak/${behandlingID}/fatt` ||
        pathname === `/api/fagsaker/${saksnummer}/utpek`
      ) {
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
