import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { createElement, PropsWithChildren } from "react";
import { Provider } from "react-redux";

import MKV from "../../../../melosyskodeverk";
import { STEG } from "../../../../felleskomponenter/stegvelger";
import { MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import { STATUS } from "../../../../services";
import { createTestStore } from "../../../../ducks/test-utils/createTestStore";

import {
  nesteStegEtterSvarArtikkel16,
  skalViseTrygdeavgiftForArtikkel16,
  useVisTrygdeavgiftForArtikkel16,
} from "./artikkel16Flyt";
import Artikkel16MottaSvar from "./artikkel16_motta_svar";
import Artikkel16Vedtak from "./artikkel16_vedtak";
import Trygdeavgift from "./trygdeavgift";

const { INNVILGELSE, DELVIS_INNVILGELSE, AVSLAG } = MKV.Koder.anmodningsperiodesvartyper;
const { FO_883_2004_ART16_1 } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;
const { UTSENDT_ARBEIDSTAKER } = MKV.Koder.behandlinger.behandlingstema;
const { SVAR_ANMODNING_MOTTATT } = MKV.Koder.behandlinger.behandlingsstatus;

const lagPropsLight = (overrides: Record<string, unknown> = {}): any => ({
  behandlingstema: { kode: UTSENDT_ARBEIDSTAKER },
  behandlingsstatus: { kode: SVAR_ANMODNING_MOTTATT },
  lovvalgsbestemmelse: FO_883_2004_ART16_1,
  featureToggles: { [MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING]: true },
  anmodningsperioder: [{ sendtUtland: true, skalBeregneTrygdeavgift: true }],
  anmodningsperiodesvar: { anmodningsperiodeSvarType: INNVILGELSE },
  anmodningsperiodesvarForm: { anmodningsperiodeSvarType: INNVILGELSE },
  soknadsperiode: { fom: "2026-01-01", tom: "2026-12-31" },
  generiskStegRedigerbart: true,
  redigerbart: true,
  aktivtSteg: false,
  avklartefakta: [],
  arbeidsland: [{ kode: "SE" }],
  vilkar: [],
  oppsummering: { behandlingsstatus: { kode: SVAR_ANMODNING_MOTTATT }, endretDato: "2026-12-01T00:00:00Z" },
  tilgjengeligeHandlers: {
    bekreftOgFortsett: vi.fn(),
    tilbake: vi.fn(),
    byggLovvalgsperioder: vi.fn(),
    oppdaterStegData: vi.fn(),
    slettStegData: vi.fn(),
    oppdater: vi.fn(),
    validerMottatteOpplysninger: vi.fn(),
  },
  ...overrides,
});

describe("skalViseTrygdeavgiftForArtikkel16", () => {
  it.each([INNVILGELSE, DELVIS_INNVILGELSE])("er sann ved %s når trygdeavgift skal beregnes", (svartype) => {
    const propsLight = lagPropsLight({ anmodningsperiodesvarForm: { anmodningsperiodeSvarType: svartype } });
    expect(skalViseTrygdeavgiftForArtikkel16(propsLight)).toBe(true);
  });

  it("er usann ved avslag", () => {
    const propsLight = lagPropsLight({ anmodningsperiodesvarForm: { anmodningsperiodeSvarType: AVSLAG } });
    expect(skalViseTrygdeavgiftForArtikkel16(propsLight)).toBe(false);
  });

  it("følger det lagrede valget, også når toggle er av", () => {
    expect(skalViseTrygdeavgiftForArtikkel16(lagPropsLight({ featureToggles: {} }))).toBe(true);
  });

  it.each([false, null, undefined])("er usann når valget om trygdeavgift er %s", (skalBeregneTrygdeavgift) => {
    const propsLight = lagPropsLight({ anmodningsperioder: [{ sendtUtland: true, skalBeregneTrygdeavgift }] });
    expect(skalViseTrygdeavgiftForArtikkel16(propsLight)).toBe(false);
  });

  it("bruker lagret svar når svarskjemaet ikke er fylt ut", () => {
    const propsLight = lagPropsLight({ anmodningsperiodesvarForm: undefined });
    expect(skalViseTrygdeavgiftForArtikkel16(propsLight)).toBe(true);
  });

  it("gir neste steg etter svar", () => {
    expect(nesteStegEtterSvarArtikkel16(lagPropsLight())).toBe(STEG.VURDERING_TRYGDEAVGIFT);
    expect(
      nesteStegEtterSvarArtikkel16(
        lagPropsLight({ anmodningsperioder: [{ sendtUtland: true, skalBeregneTrygdeavgift: false }] }),
      ),
    ).toBe(STEG.ARTIKKEL_16_VEDTAK);
  });
});

describe("stegflyt etter svar på anmodning om unntak", () => {
  it("svarsteget går til trygdeavgiftssteget når trygdeavgift skal beregnes, ellers til vedtak", () => {
    expect(new Artikkel16MottaSvar(lagPropsLight(), 3).nesteSteg()).toBe(STEG.VURDERING_TRYGDEAVGIFT);
    expect(
      new Artikkel16MottaSvar(
        lagPropsLight({ anmodningsperioder: [{ sendtUtland: true, skalBeregneTrygdeavgift: false }] }),
        3,
      ).nesteSteg(),
    ).toBe(STEG.ARTIKKEL_16_VEDTAK);
  });

  it("trygdeavgiftssteget går videre til vedtak om unntaksbestemmelse", () => {
    const kriterier = new Trygdeavgift(lagPropsLight(), 5).kriterier as any;
    expect(kriterier[0].nesteSteg).toBe(STEG.ARTIKKEL_16_VEDTAK);
  });

  it("vedtakssteget får vite at flyten har trygdeavgiftssteg", () => {
    const harTrygdeavgiftssteg = (propsLight: any) =>
      (new Artikkel16Vedtak(propsLight, 6).samleRelevanteData as any)(propsLight).harTrygdeavgiftssteg;
    expect(harTrygdeavgiftssteg(lagPropsLight())).toBe(true);
    expect(
      harTrygdeavgiftssteg(
        lagPropsLight({ anmodningsperioder: [{ sendtUtland: true, skalBeregneTrygdeavgift: false }] }),
      ),
    ).toBe(false);
  });
});

describe("useVisTrygdeavgiftForArtikkel16", () => {
  const vis = ({ toggle = true, skalBeregneTrygdeavgift = true, svartype = INNVILGELSE }) => {
    const store = createTestStore({
      featureToggle: { status: STATUS.OK, data: { [MELOSYS_ARTIKKEL_16_FORSKUDDSFAKTURERING]: toggle } },
      anmodningsperioder: { status: STATUS.OK, data: [{ sendtUtland: true, skalBeregneTrygdeavgift }] },
      anmodningsperiodesvar: { status: STATUS.OK, data: { anmodningsperiodeSvarType: svartype } },
    });
    const wrapper = ({ children }: PropsWithChildren) => createElement(Provider, { store, children });
    return renderHook(() => useVisTrygdeavgiftForArtikkel16(), { wrapper }).result.current;
  };

  it("er sann ved innvilgelse når trygdeavgift skal beregnes", () => {
    expect(vis({})).toBe(true);
  });

  it("følger det lagrede valget, også når toggle er av", () => {
    expect(vis({ toggle: false })).toBe(true);
  });

  it("er usann når trygdeavgift ikke skal beregnes", () => {
    expect(vis({ skalBeregneTrygdeavgift: false })).toBe(false);
  });

  it("er usann ved avslag", () => {
    expect(vis({ svartype: AVSLAG })).toBe(false);
  });
});
