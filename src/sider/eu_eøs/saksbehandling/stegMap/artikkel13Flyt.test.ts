import { describe, it, expect, vi } from "vitest";

import { STEG } from "../../../../felleskomponenter/stegvelger";
import * as KV from "../../../../kodeverk";
import { BOOLSK_STRING } from "../../../../constants";
import { FLYT_PRODUKSJON_DATO_EØS_13_X } from "../../../../utils/dato";

import { skalVisePeriodeOgTrygdeavgiftForArtikkel13 } from "./artikkel13Flyt";
import Arbeidsmonster from "./arbeidsmonster";
import Forretningssted from "./forretningssted";
import Artikkel13_2_b from "./artikkel13_2b";

const DATO_FØR_PRODUKSJON = FLYT_PRODUKSJON_DATO_EØS_13_X.clone().subtract(1, "days").toISOString();
const DATO_ETTER_PRODUKSJON = FLYT_PRODUKSJON_DATO_EØS_13_X.clone().add(1, "days").toISOString();

const { avklartefaktaKoder } = KV.Koder;

const fakta = (referanse: string, verdi: string, subjektID?: string) => ({ referanse, subjektID, fakta: [verdi] });

const lagPropsLight = (overrides: Record<string, unknown> = {}): any => ({
  avklartefakta: [],
  arbeidsland: [],
  lovvalgsperioder: [],
  valgteVirksomheterIkkeNaeringsDrivende: [],
  generiskStegRedigerbart: true,
  artikkel13ForskuddsfaktureringToggleEnabled: true,
  oppsummering: { behandlingsstatus: { kode: "UNDER_BEHANDLING" } },
  tilgjengeligeHandlers: { bekreftOgFortsett: vi.fn(), tilbake: vi.fn() },
  ...overrides,
});

const innsyn = (status: string, endretDato: string) =>
  lagPropsLight({ generiskStegRedigerbart: false, oppsummering: { behandlingsstatus: { kode: status }, endretDato } });

const arbeidstakerOver25ProsentINorge = [
  fakta(avklartefaktaKoder.YRKESAKTIVITET, KV.Koder.VurderingYrkesaktivitetTyper.ORDINAER_ARBEIDSTAKER),
  fakta(avklartefaktaKoder.AKTIVITET_I_NORGE, KV.Koder.VurderingVesentligAktivitetINorgeTyper.OVER_25_PROSENT),
];

describe("skalVisePeriodeOgTrygdeavgiftForArtikkel13", () => {
  it("er usann når toggle er av", () => {
    expect(
      skalVisePeriodeOgTrygdeavgiftForArtikkel13(lagPropsLight({ artikkel13ForskuddsfaktureringToggleEnabled: false })),
    ).toBe(false);
  });

  it("er sann for redigerbar behandling", () => {
    expect(skalVisePeriodeOgTrygdeavgiftForArtikkel13(lagPropsLight())).toBe(true);
  });

  it.each(["MIDLERTIDIG_LOVVALGSBESLUTNING", "IVERKSETTER_VEDTAK", "AVSLUTTET"])(
    "er usann i innsyn for vedtak fra før produksjonsdato (%s)",
    (status) => {
      expect(skalVisePeriodeOgTrygdeavgiftForArtikkel13(innsyn(status, DATO_FØR_PRODUKSJON))).toBe(false);
    },
  );

  it("er sann i innsyn for vedtak etter produksjonsdato", () => {
    expect(
      skalVisePeriodeOgTrygdeavgiftForArtikkel13(innsyn("MIDLERTIDIG_LOVVALGSBESLUTNING", DATO_ETTER_PRODUKSJON)),
    ).toBe(true);
  });
});

describe("norsk lovvalg etter artikkel 13 går til periodesteget", () => {
  it("fra arbeidsmønster", () => {
    const steg = new Arbeidsmonster(lagPropsLight({ avklartefakta: arbeidstakerOver25ProsentINorge }), 5);
    expect(steg.nesteSteg()).toBe(STEG.VURDERING_PERIODE);
  });

  it("fra forretningssted", () => {
    const propsLight = lagPropsLight({
      lovvalgsperioder: [{ lovvalgsbestemmelse: "FO_883_2004_ART13_1B1" }],
      valgteVirksomheterIkkeNaeringsDrivende: [{ virksomhetId: "123" }],
      avklartefakta: [
        fakta(avklartefaktaKoder.ARBEIDSGIVERS_FORRETNINGSSTED, "NO", "123"),
        fakta(avklartefaktaKoder.OMFATTES_I_NORGE, BOOLSK_STRING.SANN),
      ],
    });
    expect(new Forretningssted(propsLight, 6).nesteSteg()).toBe(STEG.VURDERING_PERIODE);
  });

  it("fra artikkel 13.2.b", () => {
    const propsLight = lagPropsLight({ avklartefakta: [fakta(avklartefaktaKoder.OMFATTES_I_LAND, "NO")] });
    expect(new Artikkel13_2_b(propsLight, 6).nesteSteg()).toBe(STEG.VURDERING_PERIODE);
  });

  it("men rett til vedtak når toggle er av", () => {
    const propsLight = lagPropsLight({
      avklartefakta: arbeidstakerOver25ProsentINorge,
      artikkel13ForskuddsfaktureringToggleEnabled: false,
    });
    expect(new Arbeidsmonster(propsLight, 5).nesteSteg()).toBe(STEG.ARTIKKEL_13_1_A_VEDTAK);
  });
});
