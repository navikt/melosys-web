import { Page } from "@playwright/test";
import fixture from "./eu-eos-anmodning-unntak-svar.json" with { type: "json" };
import { mockGraphql, svarJson } from "./mockUtils";

/**
 * Mocker en EU/EØS-behandling for Utsendt arbeidstaker / skip / direkte til artikkel 16 der A001 er sendt og
 * svaret (A011/A002) er mottatt, slik at «Vedtak unntaksbestemmelse» kan åpnes direkte fra steglisten.
 *
 * `svarType` overstyrer svaret på anmodningen, og `endretPeriode` perioden i svaret (ved delvis innvilgelse).
 * Med `opphørtArbeidsgiver` svarer kontrollen med OPPHØRT_ARBEIDSGIVER, med mindre kontrollen er bedt om å
 * ignorere den. `nyVurdering` gjør behandlingen til en ny vurdering.
 * Forhåndsvisning av brev svarer med en tom PDF, og request-bodyen ligger i `lagredeKall`.
 *
 * Med `forskuddsfakturering` er togglen melosys.artikkel_16.forskuddsfakturering på, og `skalBeregneTrygdeavgift`
 * er valget saksbehandler gjorde ved anmodningen. Lovvalgsperioden fra svaret er da innvilget.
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
  endretPeriode?: { fom: string; tom: string };
  nyVurdering?: boolean;
  forskuddsfakturering?: boolean;
  skalBeregneTrygdeavgift?: boolean;
}

const TOGGLE = "melosys.artikkel_16.forskuddsfakturering";

const TOM_TRYGDEAVGIFT = {
  trygdeavgiftsperioder: [],
  trygdeavgiftsgrunnlag: { skatteforholdsperioder: [], inntektskilder: [] },
  beregningsforklaringer: [],
};

/** Beregnet trygdeavgift for lovvalgsperioden fra svaret, 01.01.2027 - 31.12.2027. */
const BEREGNET_TRYGDEAVGIFT = {
  trygdeavgiftsperioder: [
    {
      fom: "2027-01-01",
      tom: "2027-12-31",
      trygdedekning: "FULL_DEKNING_EOSFO",
      inntektskildetype: "ARBEIDSINNTEKT",
      avgiftssats: 7.6,
      avgiftPerMd: 3800,
      beregningsregel: "ORDINÆR",
      harSammenslåtteInntektskilder: false,
      avgiftsdel: null,
    },
  ],
  trygdeavgiftsgrunnlag: {
    skatteforholdsperioder: [{ fomDato: "2027-01-01", tomDato: "2027-12-31", skatteplikttype: "IKKE_SKATTEPLIKTIG" }],
    inntektskilder: [
      {
        type: "ARBEIDSINNTEKT",
        arbeidsgiversavgiftBetales: false,
        avgiftspliktigInntekt: 50000,
        fomDato: "2027-01-01",
        tomDato: "2027-12-31",
        erMaanedsbelop: true,
      },
    ],
  },
  beregningsforklaringer: [],
};

export async function mockEuEosAnmodningUnntakSvar(
  page: Page,
  {
    svarType = "INNVILGELSE",
    opphørtArbeidsgiver = false,
    endretPeriode,
    nyVurdering = false,
    forskuddsfakturering = false,
    skalBeregneTrygdeavgift = false,
  }: Valg = {},
): Promise<EuEosAnmodningUnntakSvarMock> {
  const { saksnummer, behandlingID, graphql } = fixture;
  const get: Record<string, unknown> = structuredClone(fixture.get);
  const ikkeMockedeKall: string[] = [];
  const lagredeKall: LagretKall[] = [];

  const svarPath = "/api/anmodningsperioder/12/svar";
  get[svarPath] = {
    ...(get[svarPath] as object),
    anmodningsperiodeSvarType: svarType,
    ...(endretPeriode && { endretPeriode }),
  };
  if (nyVurdering) {
    (
      get[`/api/behandlinger/${behandlingID}`] as { oppsummering: { behandlingstype: unknown } }
    ).oppsummering.behandlingstype = { kode: "NY_VURDERING", term: "Ny vurdering" };
  }
  get["/api/oppgaver/oversikt"] = { journalforing: [], saksbehandling: [] };

  const trygdeavgiftPath = `/api/behandlinger/${behandlingID}/trygdeavgift/beregning`;
  if (forskuddsfakturering) {
    (get["/api/featuretoggle"] as Record<string, boolean>)[TOGGLE] = true;
    const anmodningsperioder = get[`/api/anmodningsperioder/${behandlingID}`] as {
      anmodningsperioder: Record<string, unknown>[];
    };
    anmodningsperioder.anmodningsperioder[0].skalBeregneTrygdeavgift = skalBeregneTrygdeavgift;
    const lovvalgsperioder = get[`/api/lovvalgsperioder/${behandlingID}`] as Record<string, unknown>[];
    Object.assign(lovvalgsperioder[0], { innvilgelsesResultat: "INNVILGET", lovvalgsland: "NO" });
    get[trygdeavgiftPath] = TOM_TRYGDEAVGIFT;
  }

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

      if (pathname.includes("/utkast/")) {
        return route.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4" });
      }

      if (svarerMedLagret.includes(pathname)) {
        return svarJson(route, get[pathname]);
      }

      if (speiles.includes(pathname)) {
        get[pathname] = body;
        return svarJson(route, body);
      }

      if (pathname === trygdeavgiftPath) {
        get[pathname] = BEREGNET_TRYGDEAVGIFT;
        return svarJson(route, BEREGNET_TRYGDEAVGIFT);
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
