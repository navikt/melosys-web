import { describe, it, expect, vi, beforeEach } from "vitest";
import MKV from "../../../melosyskodeverk";
import LinkGroupsFactory from "./linkgroupsFactory";
import { ContentProps } from "./types";
import {
  MELOSYS_VIS_PENSJONSOPPTJENING_POPP,
  MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING,
} from "../../../featuretoggle/toggleNavn";

// Mock React components to avoid rendering issues
vi.mock("../menypunkter", () => ({
  ArbeidsforholdOgInntekt: () => null,
  ArbeidsgiverOgVirksomhet: () => null,
  Arbeidssteder: () => null,
  Fullmektig: () => null,
  Medlemskap: () => null,
  Utenlandsoppdraget: () => null,
  Periode: () => null,
  Person: () => null,
  Familieforhold: () => null,
  LonnOgGodtgjorelser: () => null,
  OvrigOmArbeidstaker: () => null,
  VirksomhetenINorge: () => null,
}));

vi.mock("../menypunkter/fakturainformasjon", () => ({
  default: () => null,
}));

vi.mock("../../pensjonsopptjening", () => ({
  default: () => null,
}));

const { useFeatureToggleMock } = vi.hoisted(() => ({
  useFeatureToggleMock: vi.fn<(name: string) => boolean>(() => false),
}));

vi.mock("../../../featuretoggle", () => ({
  useFeatureToggle: (name: string) => useFeatureToggleMock(name),
}));

vi.mock("../../../url", () => ({
  harUnntaksregistreringFlyt: () => false,
  skalViseIngenFlyt: () => false,
}));

const { UTSENDT_ARBEIDSTAKER, BESLUTNING_LOVVALG_NORGE, YRKESAKTIV, PENSJONIST, IKKE_YRKESAKTIV, ARBEID_FLERE_LAND } =
  MKV.Koder.behandlinger.behandlingstema;

const { ÅRSAVREGNING, SØKNAD } = MKV.Koder.behandlinger.behandlingstyper;

const { SØKNAD_A1_UTSENDTE_ARBEIDSTAKERE_EØS } = MKV.Koder.mottatteopplysningertyper;

const createContentProps = (behandlingstema = UTSENDT_ARBEIDSTAKER): ContentProps => ({
  visArbeidsforholdRolleEtiketter: false,
  redigerbart: true,
  fullmektigRedigerbart: true,
  visMottatteOpplysningerData: true,
  lagreSoknadOgOppfriskSaksopplysninger: vi.fn(),
  behandlingstema,
  endreFokus: false,
});

type ConfigOverrides = {
  behandlingstema?: string;
  behandlingstype?: string;
  sakstype?: string;
  mottatteOpplysningerType?: string;
  contentProps?: ContentProps;
  sakstema?: string;
  kunFullmektig?: boolean;
  erPensjonistToggleEnabled?: boolean;
  erPensjonistEØSToggleEnabled?: boolean;
  visFakturainformasjonForArtikkel13?: boolean;
  visFakturainformasjonForArtikkel12?: boolean;
  visFakturainformasjonForNorgeUtpekt?: boolean;
  visFakturainformasjonForArtikkel16?: boolean;
};

const createConfig = (overrides: ConfigOverrides = {}) => {
  const behandlingstema = overrides.behandlingstema ?? UTSENDT_ARBEIDSTAKER;
  return {
    sakstype: MKV.Koder.sakstyper.EU_EOS,
    behandlingstema,
    behandlingstype: SØKNAD,
    mottatteOpplysningerType: SØKNAD_A1_UTSENDTE_ARBEIDSTAKERE_EØS,
    contentProps: createContentProps(behandlingstema),
    sakstema: "",
    kunFullmektig: false,
    erPensjonistToggleEnabled: false,
    erPensjonistEØSToggleEnabled: false,
    ...overrides,
  };
};

const getAllLabels = (linkGroups: ReturnType<typeof LinkGroupsFactory.createLinkGroups>) =>
  linkGroups.flatMap((g) => g.links).map((l) => l.label);

describe("LinkGroupsFactory", () => {
  beforeEach(() => {
    useFeatureToggleMock.mockReset();
    useFeatureToggleMock.mockReturnValue(false);
  });

  describe("Fakturainformasjon-menypunkt", () => {
    it("inkluderes for ARBEID_FLERE_LAND når periode- og trygdeavgiftsteget vises", () => {
      const config = createConfig({
        behandlingstema: ARBEID_FLERE_LAND,
        visFakturainformasjonForArtikkel13: true,
      });
      expect(getAllLabels(LinkGroupsFactory.createLinkGroups(config))).toContain("Fakturainformasjon");
    });

    it("inkluderes IKKE for ARBEID_FLERE_LAND når periode- og trygdeavgiftsteget ikke vises", () => {
      const config = createConfig({
        behandlingstema: ARBEID_FLERE_LAND,
        visFakturainformasjonForArtikkel13: false,
      });
      expect(getAllLabels(LinkGroupsFactory.createLinkGroups(config))).not.toContain("Fakturainformasjon");
    });

    it.each([UTSENDT_ARBEIDSTAKER, MKV.Koder.behandlinger.behandlingstema.UTSENDT_SELVSTENDIG])(
      "inkluderes for %s når periode- og trygdeavgiftsteget vises for artikkel 12",
      (behandlingstema) => {
        const config = createConfig({ behandlingstema, visFakturainformasjonForArtikkel12: true });
        expect(getAllLabels(LinkGroupsFactory.createLinkGroups(config))).toContain("Fakturainformasjon");
      },
    );

    it("inkluderes IKKE for UTSENDT_ARBEIDSTAKER uten periode- og trygdeavgiftsteget", () => {
      const config = createConfig({ behandlingstema: UTSENDT_ARBEIDSTAKER, visFakturainformasjonForArtikkel12: false });
      expect(getAllLabels(LinkGroupsFactory.createLinkGroups(config))).not.toContain("Fakturainformasjon");
    });

    it.each([true, false])(
      "inkluderes for BESLUTNING_LOVVALG_NORGE bare når trygdeavgiftssteget vises (%s)",
      (visFakturainformasjonForNorgeUtpekt) => {
        const config = createConfig({
          behandlingstema: MKV.Koder.behandlinger.behandlingstema.BESLUTNING_LOVVALG_NORGE,
          visFakturainformasjonForNorgeUtpekt,
        });
        expect(getAllLabels(LinkGroupsFactory.createLinkGroups(config)).includes("Fakturainformasjon")).toBe(
          visFakturainformasjonForNorgeUtpekt,
        );
      },
    );

    it.each([UTSENDT_ARBEIDSTAKER, MKV.Koder.behandlinger.behandlingstema.UTSENDT_SELVSTENDIG])(
      "inkluderes for %s når trygdeavgiftssteget vises etter svar på anmodning om unntak",
      (behandlingstema) => {
        const config = createConfig({ behandlingstema, visFakturainformasjonForArtikkel16: true });
        expect(getAllLabels(LinkGroupsFactory.createLinkGroups(config))).toContain("Fakturainformasjon");
      },
    );
  });

  describe("ved årsavregning", () => {
    it("skal IKKE inkludere Arbeidsgiver/virksomhet for UTSENDT_ARBEIDSTAKER", () => {
      const config = createConfig({
        behandlingstype: ÅRSAVREGNING,
        behandlingstema: UTSENDT_ARBEIDSTAKER,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).not.toContain("Arbeidsgiver/virksomhet");
    });

    it("skal IKKE inkludere Arbeidssted(er) for UTSENDT_ARBEIDSTAKER", () => {
      const config = createConfig({
        behandlingstype: ÅRSAVREGNING,
        behandlingstema: UTSENDT_ARBEIDSTAKER,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).not.toContain("Arbeidssted(er)");
    });

    it("skal IKKE inkludere Arbeidsgiver/virksomhet for YRKESAKTIV", () => {
      const config = createConfig({
        behandlingstype: ÅRSAVREGNING,
        behandlingstema: YRKESAKTIV,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).not.toContain("Arbeidsgiver/virksomhet");
    });

    it("skal IKKE inkludere Arbeidssted(er) for YRKESAKTIV", () => {
      const config = createConfig({
        behandlingstype: ÅRSAVREGNING,
        behandlingstema: YRKESAKTIV,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).not.toContain("Arbeidssted(er)");
    });

    it("skal fortsatt inkludere Fullmektig ved årsavregning", () => {
      const config = createConfig({
        behandlingstype: ÅRSAVREGNING,
        behandlingstema: UTSENDT_ARBEIDSTAKER,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Fullmektig");
    });
  });

  describe("ved vanlig søknadsbehandling", () => {
    it("skal inkludere Arbeidsgiver/virksomhet for UTSENDT_ARBEIDSTAKER", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: UTSENDT_ARBEIDSTAKER,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Arbeidsgiver/virksomhet");
    });

    it("skal inkludere Arbeidssted(er) for UTSENDT_ARBEIDSTAKER", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: UTSENDT_ARBEIDSTAKER,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Arbeidssted(er)");
    });

    it("skal inkludere Arbeidssted(er) for YRKESAKTIV", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: YRKESAKTIV,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Arbeidssted(er)");
    });
  });

  describe("Pensjonsopptjening-menypunkt", () => {
    const enablePensjonsopptjening = () => {
      useFeatureToggleMock.mockImplementation((name) => name === MELOSYS_VIS_PENSJONSOPPTJENING_POPP);
    };

    it("inkluderes for UTSENDT_ARBEIDSTAKER ved årsavregning når toggle er på", () => {
      enablePensjonsopptjening();
      const config = createConfig({ behandlingstype: ÅRSAVREGNING, behandlingstema: UTSENDT_ARBEIDSTAKER });
      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const fraRegister = linkGroups.find((g) => g.label === "FRA REGISTER");
      expect(fraRegister?.links.map((l) => l.label)).toContain("Pensjonsopptjening");
    });

    it("inkluderes for YRKESAKTIV ved årsavregning når toggle er på", () => {
      enablePensjonsopptjening();
      const config = createConfig({ behandlingstype: ÅRSAVREGNING, behandlingstema: YRKESAKTIV });
      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const fraRegister = linkGroups.find((g) => g.label === "FRA REGISTER");
      expect(fraRegister?.links.map((l) => l.label)).toContain("Pensjonsopptjening");
    });

    it("inkluderes for PENSJONIST ved årsavregning når toggle er på", () => {
      enablePensjonsopptjening();
      const config = createConfig({ behandlingstype: ÅRSAVREGNING, behandlingstema: PENSJONIST });
      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const fraRegister = linkGroups.find((g) => g.label === "FRA REGISTER");
      expect(fraRegister?.links.map((l) => l.label)).toContain("Pensjonsopptjening");
    });

    it("inkluderes for IKKE_YRKESAKTIV ved årsavregning når toggle er på", () => {
      enablePensjonsopptjening();
      const config = createConfig({ behandlingstype: ÅRSAVREGNING, behandlingstema: IKKE_YRKESAKTIV });
      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const fraRegister = linkGroups.find((g) => g.label === "FRA REGISTER");
      expect(fraRegister?.links.map((l) => l.label)).toContain("Pensjonsopptjening");
    });

    it("inkluderes IKKE når toggle er av", () => {
      const config = createConfig({ behandlingstype: ÅRSAVREGNING, behandlingstema: UTSENDT_ARBEIDSTAKER });
      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      expect(getAllLabels(linkGroups)).not.toContain("Pensjonsopptjening");
    });

    it("inkluderes IKKE for vanlig SØKNAD selv om toggle er på", () => {
      enablePensjonsopptjening();
      const config = createConfig({ behandlingstype: SØKNAD, behandlingstema: UTSENDT_ARBEIDSTAKER });
      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      expect(getAllLabels(linkGroups)).not.toContain("Pensjonsopptjening");
    });
  });

  describe("Fakturainformasjon for ARBEID_KUN_NORGE", () => {
    const { ARBEID_KUN_NORGE } = MKV.Koder.behandlinger.behandlingstema;

    it("inkluderes når forskuddsfakturering-toggle er på", () => {
      useFeatureToggleMock.mockImplementation((name) => name === MELOSYS_ARBEID_KUN_NORGE_FORSKUDDSFAKTURERING);
      const linkGroups = LinkGroupsFactory.createLinkGroups(createConfig({ behandlingstema: ARBEID_KUN_NORGE }));
      const fraRegister = linkGroups.find((g) => g.label === "FRA REGISTER");
      expect(fraRegister?.links.map((l) => l.label)).toContain("Fakturainformasjon");
    });

    it("inkluderes IKKE når forskuddsfakturering-toggle er av", () => {
      const linkGroups = LinkGroupsFactory.createLinkGroups(createConfig({ behandlingstema: ARBEID_KUN_NORGE }));
      expect(getAllLabels(linkGroups)).not.toContain("Fakturainformasjon");
    });
  });

  describe("BESLUTNING_LOVVALG_NORGE ved vanlig søknadsbehandling", () => {
    it("skal inkludere Arbeidsgiver/virksomhet", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: BESLUTNING_LOVVALG_NORGE,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Arbeidsgiver/virksomhet");
    });

    it("skal inkludere Arbeidssted(er)", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: BESLUTNING_LOVVALG_NORGE,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Arbeidssted(er)");
    });

    it("skal inkludere Fullmektig", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: BESLUTNING_LOVVALG_NORGE,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Fullmektig");
    });

    it("skal inkludere Periode og land", () => {
      const config = createConfig({
        behandlingstype: SØKNAD,
        behandlingstema: BESLUTNING_LOVVALG_NORGE,
      });

      const linkGroups = LinkGroupsFactory.createLinkGroups(config);
      const allLabels = getAllLabels(linkGroups);

      expect(allLabels).toContain("Periode og land");
    });
  });

  describe("redigerbarhet for Fullmektig", () => {
    it("skal la Fullmektig være redigerbar selv om panelene er låst, f.eks. etter sendt A001", () => {
      const config = createConfig({
        contentProps: { ...createContentProps(), redigerbart: false, fullmektigRedigerbart: true },
      });

      const links = LinkGroupsFactory.createLinkGroups(config).flatMap((g) => g.links);
      const redigerbartFor = (label: string) =>
        (links.find((l) => l.label === label)!.content as React.ReactElement<{ redigerbart: boolean }>).props
          .redigerbart;

      expect(redigerbartFor("Fullmektig")).toBe(true);
      expect(redigerbartFor("Arbeidsgiver/virksomhet")).toBe(false);
    });
  });
});
