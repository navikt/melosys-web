import { Page } from "@playwright/test";
import fixture from "./eu-eos-utsendt-arbeidstaker.json" with { type: "json" };
import trygdeavgiftFixture from "./eu-eos-artikkel12-trygdeavgift.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Utsendt arbeidstaker der alle steg frem til «Vurdering arbeidstaker» er fullført,
 * og utsendingsvilkåret etter artikkel 12.1 er oppfylt. Søknadsperioden er 01.08.2026 - 31.08.2026.
 *
 * Alle POST- og PUT-kall fanges i `lagredeKall` slik at testene kan verifisere payload.
 * Lagrede avklartefakta, lovvalgsperioder og vilkår speiles tilbake på senere GET-kall.
 *
 * `forskuddsfakturering` styrer togglen melosys.artikkel_12.forskuddsfakturering.
 * `innsynMedVedtak` gir en ikke-redigerbar, avsluttet behandling med fattet vedtak og lagret lovvalgsperiode.
 * `storbritannia` gjør Storbritannia til eneste søknadsland, slik at bestemmelse etter konvensjonen kan velges.
 * `mottakerinstitusjoner` er institusjonene i arbeidslandet (Estland) som kan motta SED.
 * `nyVurdering` gjør behandlingen til en ny vurdering.
 * Forhåndsvisning av brev og SED svarer med en tom PDF, og request-bodyen ligger i `lagredeKall`.
 */

export interface LagretKall {
  method: string;
  path: string;
  body: unknown;
}

export interface EuEosArtikkel12Mock {
  behandlingID: number;
  url: string;
  lagredeKall: LagretKall[];
  /** Kall som ikke har en mock (method + path). Bør være tom etter testen. */
  ikkeMockedeKall: string[];
}

const TOGGLE = "melosys.artikkel_12.forskuddsfakturering";

export const INNVILGET_LOVVALGSPERIODE = {
  periodeID: "61",
  fomDato: "2026-08-01",
  tomDato: "2026-08-31",
  lovvalgsbestemmelse: "FO_883_2004_ART12_1",
  tilleggBestemmelse: null,
  medlemskapsperiodeID: null,
  innvilgelsesResultat: "INNVILGET",
  lovvalgsland: "NO",
  trygdeDekning: "FULL_DEKNING_EOSFO",
  medlemskapstype: "PLIKTIG",
};

export interface Mottakerinstitusjon {
  id: string;
  navn: string;
}

interface Valg {
  forskuddsfakturering: boolean;
  innsynMedVedtak?: { endretDato: string };
  storbritannia?: boolean;
  mottakerinstitusjoner?: Mottakerinstitusjon[];
  nyVurdering?: boolean;
}

export async function mockEuEosArtikkel12(
  page: Page,
  {
    forskuddsfakturering,
    innsynMedVedtak,
    storbritannia = false,
    mottakerinstitusjoner = [],
    nyVurdering = false,
  }: Valg,
): Promise<EuEosArtikkel12Mock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];

  (get["/api/featuretoggle"] as Record<string, boolean>)[TOGGLE] = forskuddsfakturering;
  get[`/api/lovvalgsperioder/${behandlingID}`] = [INNVILGET_LOVVALGSPERIODE];
  if (storbritannia) {
    (get[`/api/mottatteopplysninger/${behandlingID}`] as { data: { soeknadsland: unknown } }).data.soeknadsland = {
      landkoder: ["GB"],
      flereLandUkjentHvilke: false,
    };
    get[`/api/lovvalgsperioder/${behandlingID}`] = [];
  }
  if (innsynMedVedtak) {
    const behandling = get[`/api/behandlinger/${behandlingID}`] as {
      redigerbart: boolean;
      oppsummering: { behandlingsstatus: unknown; behandlingsresultattype: unknown; endretDato: string };
    };
    behandling.redigerbart = false;
    behandling.oppsummering.behandlingsstatus = { kode: "AVSLUTTET", term: "Avsluttet" };
    behandling.oppsummering.behandlingsresultattype = { kode: "FASTSATT_LOVVALGSLAND", term: "Fastsatt lovvalgsland" };
    behandling.oppsummering.endretDato = innsynMedVedtak.endretDato;
  }
  if (nyVurdering) {
    (
      get[`/api/behandlinger/${behandlingID}`] as { oppsummering: { behandlingstype: unknown } }
    ).oppsummering.behandlingstype = { kode: "NY_VURDERING", term: "Ny vurdering" };
  }
  get[`/api/behandlinger/${behandlingID}/trygdeavgift/beregning`] = trygdeavgiftFixture.tom;
  get["/api/oppgaver/oversikt"] = { journalforing: [], saksbehandling: [] };

  const speiles = [
    `/api/avklartefakta/${behandlingID}`,
    `/api/lovvalgsperioder/${behandlingID}`,
    `/api/anmodningsperioder/${behandlingID}`,
    `/api/utpekingsperioder/${behandlingID}`,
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

      // Brevlisten for Storbritannia-konvensjonen henter fullmektig
      if (method === "GET" && pathname === `/api/fagsaker/${saksnummer}/aktoerer/`) {
        return svarJson(route, []);
      }

      if (method === "GET" && pathname.startsWith("/api/eessi/mottakerinstitusjoner/")) {
        return svarJson(route, mottakerinstitusjoner);
      }

      if (method !== "POST" && method !== "PUT") {
        ikkeMockedeKall.push(`${method} ${pathname}`);
        return route.fulfill({ status: 404, body: `Ingen mock for ${method} ${pathname}` });
      }

      const body = request.postDataJSON() as unknown;
      lagredeKall.push({ method, path: pathname, body });

      if (pathname.endsWith("/utkast") || pathname.includes("/utkast/")) {
        return route.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4" });
      }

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
