import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { createElement, PropsWithChildren } from "react";
import { Provider } from "react-redux";

import MKV from "../../../../melosyskodeverk";
import { STEG } from "../../../../felleskomponenter/stegvelger";
import { MELOSYS_ARTIKKEL_12_FORSKUDDSFAKTURERING } from "../../../../featuretoggle/toggleNavn";
import { FLYT_PRODUKSJON_DATO_EØS_12_X } from "../../../../utils/dato";

import { STATUS } from "../../../../services";
import { createTestStore } from "../../../../ducks/test-utils/createTestStore";

import {
  nesteStegVedInnvilgelseArtikkel12,
  skalVisePeriodeOgTrygdeavgiftForArtikkel12,
  useVisFakturainformasjonForArtikkel12,
} from "./artikkel12Flyt";
import Artikkel12_1 from "./artikkel12_1";
import Artikkel12_2 from "./artikkel12_2";
import Trygdeavgift from "./trygdeavgift";
import Periode from "./periode";
import Vedtak from "./vedtak";

const { FO_883_2004_ART12_1, FO_883_2004_ART12_2 } = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_883_2004;
const {
  KONV_EFTA_STORBRITANNIA_ART14_1,
  KONV_EFTA_STORBRITANNIA_ART14_2,
  KONV_EFTA_STORBRITANNIA_ART16_1,
  KONV_EFTA_STORBRITANNIA_ART16_3,
  KONV_EFTA_STORBRITANNIA_ART18_1,
} = MKV.Koder.lovvalgsbestemmelser.lovvalgbestemmelser_konv_efta_storbritannia;
const { UTSENDT_ARBEIDSTAKER, UTSENDT_SELVSTENDIG, ARBEID_FLERE_LAND } = MKV.Koder.behandlinger.behandlingstema;
const { UNDER_BEHANDLING, AVSLUTTET, IVERKSETTER_VEDTAK } = MKV.Koder.behandlinger.behandlingsstatus;

const DATO_FØR_PRODUKSJON = FLYT_PRODUKSJON_DATO_EØS_12_X.clone().subtract(1, "days").toISOString();
const DATO_ETTER_PRODUKSJON = FLYT_PRODUKSJON_DATO_EØS_12_X.clone().add(1, "days").toISOString();

const lagPropsLight = (overrides: Record<string, unknown> = {}): any => ({
  behandlingstema: { kode: UTSENDT_ARBEIDSTAKER },
  lovvalgsbestemmelse: FO_883_2004_ART12_1,
  utsendingsvilkår: { oppfylt: true },
  unntaksvilkår: undefined,
  featureToggles: { [MELOSYS_ARTIKKEL_12_FORSKUDDSFAKTURERING]: true },
  generiskStegRedigerbart: true,
  aktivtSteg: false,
  avklartefakta: [],
  arbeidsland: [{ kode: "EE" }],
  vilkar: [],
  artikkel12_vedtak_skjema: {},
  oppsummering: { behandlingsstatus: { kode: UNDER_BEHANDLING }, endretDato: DATO_ETTER_PRODUKSJON },
  tilgjengeligeHandlers: {
    bekreftOgFortsett: vi.fn(),
    tilbake: vi.fn(),
    byggLovvalgsperioder: vi.fn(),
    oppdaterStegData: vi.fn(),
    slettStegData: vi.fn(),
    oppdater: vi.fn(),
    validerMottatteOpplysninger: vi.fn(),
    hentFullmektig: vi.fn().mockResolvedValue([]),
  },
  ...overrides,
});

const innsyn = (status: string, endretDato: string) =>
  lagPropsLight({ generiskStegRedigerbart: false, oppsummering: { behandlingsstatus: { kode: status }, endretDato } });

describe("skalVisePeriodeOgTrygdeavgiftForArtikkel12", () => {
  it.each([
    [UTSENDT_ARBEIDSTAKER, FO_883_2004_ART12_1],
    [UTSENDT_SELVSTENDIG, FO_883_2004_ART12_2],
  ])("er sann ved innvilgelse for %s etter %s", (behandlingstema, lovvalgsbestemmelse) => {
    expect(
      skalVisePeriodeOgTrygdeavgiftForArtikkel12(
        lagPropsLight({ behandlingstema: { kode: behandlingstema }, lovvalgsbestemmelse }),
      ),
    ).toBe(true);
  });

  it("er usann når toggle er av", () => {
    expect(skalVisePeriodeOgTrygdeavgiftForArtikkel12(lagPropsLight({ featureToggles: {} }))).toBe(false);
  });

  it("er usann når utsendingsvilkåret ikke er oppfylt", () => {
    expect(skalVisePeriodeOgTrygdeavgiftForArtikkel12(lagPropsLight({ utsendingsvilkår: { oppfylt: false } }))).toBe(
      false,
    );
  });

  it.each([
    [UTSENDT_ARBEIDSTAKER, KONV_EFTA_STORBRITANNIA_ART14_1],
    [UTSENDT_SELVSTENDIG, KONV_EFTA_STORBRITANNIA_ART14_2],
  ])("er sann ved innvilgelse for %s etter Storbritannia-konvensjonen (%s)", (behandlingstema, lovvalgsbestemmelse) => {
    expect(
      skalVisePeriodeOgTrygdeavgiftForArtikkel12(
        lagPropsLight({ behandlingstema: { kode: behandlingstema }, lovvalgsbestemmelse }),
      ),
    ).toBe(true);
  });

  it.each([KONV_EFTA_STORBRITANNIA_ART16_1, KONV_EFTA_STORBRITANNIA_ART16_3, KONV_EFTA_STORBRITANNIA_ART18_1])(
    "er usann for sokkel/skip og anmodning etter Storbritannia-konvensjonen (%s)",
    (lovvalgsbestemmelse) => {
      expect(skalVisePeriodeOgTrygdeavgiftForArtikkel12(lagPropsLight({ lovvalgsbestemmelse }))).toBe(false);
    },
  );

  it("er usann for andre behandlingstema", () => {
    expect(
      skalVisePeriodeOgTrygdeavgiftForArtikkel12(lagPropsLight({ behandlingstema: { kode: ARBEID_FLERE_LAND } })),
    ).toBe(false);
  });

  it.each([AVSLUTTET, IVERKSETTER_VEDTAK])("er usann i innsyn for vedtak fra før produksjonsdato (%s)", (status) => {
    expect(skalVisePeriodeOgTrygdeavgiftForArtikkel12(innsyn(status, DATO_FØR_PRODUKSJON))).toBe(false);
  });

  it("er sann i innsyn for vedtak etter produksjonsdato", () => {
    expect(skalVisePeriodeOgTrygdeavgiftForArtikkel12(innsyn(AVSLUTTET, DATO_ETTER_PRODUKSJON))).toBe(true);
  });

  it("er sann for ny vurdering av vedtak fra før produksjonsdato", () => {
    expect(
      skalVisePeriodeOgTrygdeavgiftForArtikkel12(
        lagPropsLight({
          oppsummering: { behandlingsstatus: { kode: UNDER_BEHANDLING }, endretDato: DATO_FØR_PRODUKSJON },
        }),
      ),
    ).toBe(true);
  });

  it("gir neste steg", () => {
    expect(nesteStegVedInnvilgelseArtikkel12(lagPropsLight())).toBe(STEG.VURDERING_PERIODE);
    expect(nesteStegVedInnvilgelseArtikkel12(lagPropsLight({ featureToggles: {} }))).toBe(STEG.VEDTAK);
  });
});

describe("stegflyt ved innvilgelse etter artikkel 12", () => {
  it.each([
    ["12.1", Artikkel12_1, UTSENDT_ARBEIDSTAKER, FO_883_2004_ART12_1],
    ["12.2", Artikkel12_2, UTSENDT_SELVSTENDIG, FO_883_2004_ART12_2],
    ["14.1 (Storbritannia)", Artikkel12_1, UTSENDT_ARBEIDSTAKER, KONV_EFTA_STORBRITANNIA_ART14_1],
    ["14.2 (Storbritannia)", Artikkel12_2, UTSENDT_SELVSTENDIG, KONV_EFTA_STORBRITANNIA_ART14_2],
  ])("vurdering %s går til periodesteget med toggle og til vedtak uten", (_, StegKlasse, tema, bestemmelse) => {
    const props = { behandlingstema: { kode: tema }, lovvalgsbestemmelse: bestemmelse };
    expect(new StegKlasse(lagPropsLight(props), 4).nesteSteg()).toBe(STEG.VURDERING_PERIODE);
    expect(new StegKlasse(lagPropsLight({ ...props, featureToggles: {} }), 4).nesteSteg()).toBe(STEG.VEDTAK);
  });

  it("anmodning om unntak går fortsatt til artikkel 16", () => {
    const propsLight = lagPropsLight({
      lovvalgsbestemmelse: undefined,
      utsendingsvilkår: { oppfylt: false, begrunnelseKoder: ["KODE"] },
      unntaksvilkår: { oppfylt: true },
    });
    expect(new Artikkel12_1(propsLight, 4).nesteSteg()).toBe(STEG.ARTIKKEL_16_ANMODNING);
  });

  it("periodesteget går videre til trygdeavgift og låser bestemmelsen", () => {
    const propsLight = lagPropsLight();
    const steg = new Periode(propsLight, 5);
    expect(steg.nesteSteg()).toBe(STEG.VURDERING_TRYGDEAVGIFT);
    expect((steg.samleRelevanteData as any)(propsLight).låsLovvalgsbestemmelse).toBe(true);
  });

  it("trygdeavgiftssteget går videre til vedtak", () => {
    const kriterier = new Trygdeavgift(lagPropsLight(), 6).kriterier as any;
    expect(kriterier[0].nesteSteg).toBe(STEG.VEDTAK);
  });

  it("vedtakssteget skjuler periode med toggle og viser den uten", () => {
    const visPeriode = (propsLight: any) =>
      (new Vedtak(propsLight, 7).samleRelevanteData as any)(propsLight).visPeriode;
    expect(visPeriode(lagPropsLight())).toBe(false);
    expect(visPeriode(lagPropsLight({ featureToggles: {} }))).toBe(true);
  });
});

describe("useVisFakturainformasjonForArtikkel12", () => {
  const visFakturainformasjon = ({ toggle = true, lovvalgsland = "NO", lovvalgsbestemmelse = FO_883_2004_ART12_1 }) => {
    const store = createTestStore({
      featureToggle: { status: STATUS.OK, data: { [MELOSYS_ARTIKKEL_12_FORSKUDDSFAKTURERING]: toggle } },
      behandlinger: {
        data: {
          redigerbart: true,
          oppsummering: {
            behandlingstema: { kode: UTSENDT_ARBEIDSTAKER },
            behandlingsstatus: { kode: UNDER_BEHANDLING },
            endretDato: DATO_ETTER_PRODUKSJON,
          },
        },
      },
      lovvalgsperioder: { data: [{ lovvalgsbestemmelse, lovvalgsland }] },
    });
    const wrapper = ({ children }: PropsWithChildren) => createElement(Provider, { store, children });
    return renderHook(() => useVisFakturainformasjonForArtikkel12(), { wrapper }).result.current;
  };

  it("er sann ved innvilgelse etter artikkel 12 med toggle på", () => {
    expect(visFakturainformasjon({})).toBe(true);
  });

  it("er usann med toggle av", () => {
    expect(visFakturainformasjon({ toggle: false })).toBe(false);
  });

  it("er usann ved avslag, som ikke har Norge som lovvalgsland", () => {
    expect(visFakturainformasjon({ lovvalgsland: null as unknown as string })).toBe(false);
  });

  it("er sann for Storbritannia-konvensjonen artikkel 14.1", () => {
    expect(visFakturainformasjon({ lovvalgsbestemmelse: KONV_EFTA_STORBRITANNIA_ART14_1 })).toBe(true);
  });

  it("er usann for sokkel/skip etter Storbritannia-konvensjonen", () => {
    expect(visFakturainformasjon({ lovvalgsbestemmelse: KONV_EFTA_STORBRITANNIA_ART16_1 })).toBe(false);
  });
});
