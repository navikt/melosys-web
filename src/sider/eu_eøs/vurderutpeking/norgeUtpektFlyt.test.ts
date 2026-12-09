import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { createElement, PropsWithChildren } from "react";
import { Provider } from "react-redux";

import MKV from "../../../melosyskodeverk";
import { STEG } from "../../../felleskomponenter/stegvelger";
import { MELOSYS_NORGE_UTPEKT_FORSKUDDSFAKTURERING } from "../../../featuretoggle/toggleNavn";
import { FLYT_PRODUKSJON_DATO_NORGE_UTPEKT } from "../../../utils/dato";
import { STATUS } from "../../../services";
import { createTestStore } from "../../../ducks/test-utils/createTestStore";

import {
  nesteStegVedGodkjentUtpekingAvNorge,
  skalViseTrygdeavgiftForNorgeUtpekt,
  useVisFakturainformasjonForNorgeUtpekt,
} from "./norgeUtpektFlyt";
import VurderUtpeking from "./stegMap/vurderutpeking";
import Trygdeavgift from "./stegMap/trygdeavgift";

const { BESLUTNING_LOVVALG_NORGE, BESLUTNING_LOVVALG_ANNET_LAND } = MKV.Koder.behandlinger.behandlingstema;
const { UNDER_BEHANDLING, AVSLUTTET, MIDLERTIDIG_LOVVALGSBESLUTNING, IVERKSETTER_VEDTAK } =
  MKV.Koder.behandlinger.behandlingsstatus;
const { GODKJENT, IKKE_GODKJENT } = MKV.Koder.utfallregistreringunntak;
const { FO_883_2004_ART13_1A } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;

const DATO_FØR_PRODUKSJON = FLYT_PRODUKSJON_DATO_NORGE_UTPEKT.clone().subtract(1, "days").toISOString();
const DATO_ETTER_PRODUKSJON = FLYT_PRODUKSJON_DATO_NORGE_UTPEKT.clone().add(1, "days").toISOString();

const lagPropsLight = (overrides: Record<string, unknown> = {}): any => ({
  behandlingstema: { kode: BESLUTNING_LOVVALG_NORGE },
  featureToggles: { [MELOSYS_NORGE_UTPEKT_FORSKUDDSFAKTURERING]: true },
  generiskStegRedigerbart: true,
  avklartefakta: [],
  arbeidsland: [],
  lovvalgsperioder: [{ lovvalgsbestemmelse: FO_883_2004_ART13_1A }],
  saksopplysninger: {},
  vurder_utpeking_skjema: { utpekingVurdering: GODKJENT },
  vurderUtpekingValid: true,
  oppsummering: { behandlingsstatus: { kode: UNDER_BEHANDLING }, endretDato: DATO_ETTER_PRODUKSJON },
  tilgjengeligeHandlers: {
    bekreftOgFortsett: vi.fn(),
    tilbake: vi.fn(),
    oppdaterStegData: vi.fn(),
    slettStegData: vi.fn(),
    oppdater: vi.fn(),
  },
  ...overrides,
});

const innsyn = (status: string, endretDato: string) =>
  lagPropsLight({ generiskStegRedigerbart: false, oppsummering: { behandlingsstatus: { kode: status }, endretDato } });

const nesteSteg = (steg: any) =>
  (steg.kriterier as { exec: () => boolean; nesteSteg: string }[]).find((k) => k.exec())?.nesteSteg;

describe("skalViseTrygdeavgiftForNorgeUtpekt", () => {
  it("er sann for beslutning om norsk lovvalg med toggle på", () => {
    expect(skalViseTrygdeavgiftForNorgeUtpekt(lagPropsLight())).toBe(true);
  });

  it("er usann når toggle er av", () => {
    expect(skalViseTrygdeavgiftForNorgeUtpekt(lagPropsLight({ featureToggles: {} }))).toBe(false);
  });

  it("er usann for beslutning om lovvalg i annet land", () => {
    expect(
      skalViseTrygdeavgiftForNorgeUtpekt(lagPropsLight({ behandlingstema: { kode: BESLUTNING_LOVVALG_ANNET_LAND } })),
    ).toBe(false);
  });

  it.each([AVSLUTTET, MIDLERTIDIG_LOVVALGSBESLUTNING, IVERKSETTER_VEDTAK])(
    "er usann i innsyn for vedtak fra før produksjonsdato (%s)",
    (status) => {
      expect(skalViseTrygdeavgiftForNorgeUtpekt(innsyn(status, DATO_FØR_PRODUKSJON))).toBe(false);
    },
  );

  it("er sann i innsyn for vedtak etter produksjonsdato", () => {
    expect(skalViseTrygdeavgiftForNorgeUtpekt(innsyn(MIDLERTIDIG_LOVVALGSBESLUTNING, DATO_ETTER_PRODUKSJON))).toBe(
      true,
    );
  });

  it("gir neste steg", () => {
    expect(nesteStegVedGodkjentUtpekingAvNorge(lagPropsLight())).toBe(STEG.VURDERING_TRYGDEAVGIFT);
    expect(nesteStegVedGodkjentUtpekingAvNorge(lagPropsLight({ featureToggles: {} }))).toBe(
      STEG.GODKJENN_UTPEKING_NORGE,
    );
  });
});

describe("stegflyt ved beslutning om norsk lovvalg", () => {
  it("godkjent utpeking går til trygdeavgift med toggle og til vedtak uten", () => {
    expect(nesteSteg(new VurderUtpeking(lagPropsLight(), 2))).toBe(STEG.VURDERING_TRYGDEAVGIFT);
    expect(nesteSteg(new VurderUtpeking(lagPropsLight({ featureToggles: {} }), 2))).toBe(STEG.GODKJENN_UTPEKING_NORGE);
  });

  it("avvist utpeking går fortsatt til avvis utpeking", () => {
    const propsLight = lagPropsLight({ vurder_utpeking_skjema: { utpekingVurdering: IKKE_GODKJENT } });
    expect(nesteSteg(new VurderUtpeking(propsLight, 2))).toBe(STEG.AVSLAA_UTPEKING);
  });

  it("trygdeavgiftssteget går videre til vedtaket for godkjent utpeking", () => {
    const steg = new Trygdeavgift(lagPropsLight(), 3);
    expect((steg.kriterier as { nesteSteg: string }[]).map((k) => k.nesteSteg)).toEqual([STEG.GODKJENN_UTPEKING_NORGE]);
    expect(steg.id).toBe(STEG.VURDERING_TRYGDEAVGIFT);
  });
});

describe("useVisFakturainformasjonForNorgeUtpekt", () => {
  const visFakturainformasjon = ({ toggle = true, lovvalgsland = "NO" as string | null }) => {
    const store = createTestStore({
      featureToggle: { status: STATUS.OK, data: { [MELOSYS_NORGE_UTPEKT_FORSKUDDSFAKTURERING]: toggle } },
      behandlinger: {
        data: {
          redigerbart: true,
          oppsummering: {
            behandlingstema: { kode: BESLUTNING_LOVVALG_NORGE },
            behandlingsstatus: { kode: UNDER_BEHANDLING },
            endretDato: DATO_ETTER_PRODUKSJON,
          },
        },
      },
      lovvalgsperioder: { data: [{ lovvalgsbestemmelse: FO_883_2004_ART13_1A, lovvalgsland }] },
    } as any);
    const wrapper = ({ children }: PropsWithChildren) => createElement(Provider, { store, children });
    return renderHook(() => useVisFakturainformasjonForNorgeUtpekt(), { wrapper }).result.current;
  };

  it("er sann når Norge er lovvalgsland og toggle er på", () => {
    expect(visFakturainformasjon({})).toBe(true);
  });

  it("er usann med toggle av", () => {
    expect(visFakturainformasjon({ toggle: false })).toBe(false);
  });

  it("er usann når utpekingen er avvist og det ikke er norsk lovvalgsperiode", () => {
    expect(visFakturainformasjon({ lovvalgsland: null })).toBe(false);
  });
});
