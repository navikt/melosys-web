import { ReactElement } from "react";
import { act, fireEvent, renderHook, screen, waitFor } from "@testing-library/react";
import { FieldValues, FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { renderWithProviders } from "../../../../ducks/test-utils/renderWithProviders";
import { EditerbartElementListeRHF } from "./editerbartElementListe";
import Skip from "../arbeidssteder/skip/redigerer";
import Fly from "../arbeidssteder/fly/redigerer";
import Offshore from "../arbeidssteder/offshore/redigerer";
import Land from "../arbeidssteder/land/redigerer";
import Familie from "../familieforhold/medfolgendeFamilie/redigerer";
import Utland from "../arbeidsgiver_og_virksomhet/enkeltArbeidsforholdUtlandRedigerer/enkeltArbeidsforholdUtland";
import { ArbeidsforholdNorgeListeRHF } from "../arbeidsgiver_og_virksomhet/arbeidsforholdNorgeListe/arbeidsforholdNorgeListe";
import { RepresentantIUtlandetRHF } from "../arbeidssteder/representantIUtlandet/representantIUtlandet";
import soknadSchema from "../../../../ducks/form/soknadSchema";

vi.mock("../kontaktopplysninger/useKontaktopplysninger", () => ({
  default: () => [{}, vi.fn(), vi.fn(), vi.fn()],
}));

function visSkjema(innhold: ReactElement, defaultValues: Record<string, unknown>, valider = false) {
  const { result } = renderHook(() =>
    useForm({
      defaultValues,
      resolver: valider ? yupResolver<FieldValues, unknown, FieldValues>(soknadSchema) : undefined,
    }),
  );
  renderWithProviders(<FormProvider {...result.current}>{innhold}</FormProvider>);
  return result.current;
}

function vis(innhold: ReactElement, defaultValues: Record<string, unknown>) {
  return visSkjema(innhold, defaultValues).getValues;
}

const liste = {
  redigerbart: true,
  flereRedigeringsknapper: false,
  leggTilTekst: "Legg til",
  tittelTekst: "Liste",
  hentDefaultElement: () => ({}),
  harData: (rader: unknown[]) => rader.length > 0,
  redigeringUtfortKomponent: () => null,
};

function klikk(name: string, index = 0) {
  fireEvent.click(screen.getAllByRole("button", { name })[index]);
}

function fyllInn(name: string, value: string) {
  fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
}

it.each([
  ["arbeidPaaLand.fysiskeArbeidssteder", Land, "Postnummer", "adresse.postnummer"],
  ["arbeidsstedFly", Fly, "Navn på hjemmebase", "hjemmebaseNavn"],
  ["arbeidsstedOffshore", Offshore, "Navn på innretning", "enhetNavn"],
  ["medfolgendeBarn", Familie, "Fullt navn", "navn"],
] as const)("beholder endringer i %s når redigereren lukkes", async (feltNavn, redigerer, label, felt) => {
  const les = vis(<EditerbartElementListeRHF {...liste} feltNavn={feltNavn} redigererKomponent={redigerer} />, {});
  klikk("Legg til");
  fyllInn(label, "1234");
  klikk("Lagre");
  await screen.findByRole("button", { name: "Rediger" });
  expect(les(`${feltNavn}.0.${felt}`)).toBe("1234");
  klikk("Rediger");
  expect(screen.getByRole("textbox", { name: label })).toHaveValue("1234");
});

it("beholder riktig skip etter sletting og nullstiller flaggstat ved bytte av fartsområde", async () => {
  const { getValues: les, setValue } = visSkjema(
    <EditerbartElementListeRHF {...liste} feltNavn="arbeidsstedSkip" redigererKomponent={Skip} />,
    {
      arbeidsstedSkip: [
        { enhetNavn: "Første" },
        { enhetNavn: "Andre", fartsomradeKode: "UTENRIKS", flaggLandkode: "IS" },
      ],
    },
  );
  klikk("Rediger");
  klikk("Slett arbeidssted");
  await act(async () => {
    fireEvent.click(screen.getByRole("radio", { name: "Innenfor territorialfarvann" }));
  });
  expect(les("arbeidsstedSkip")).toEqual([{ enhetNavn: "Andre", fartsomradeKode: "INNENRIKS", flaggLandkode: null }]);
  act(() => setValue("arbeidsstedSkip.0.fartsomradeKode", "UTENRIKS"));
  expect(screen.getByRole("radio", { name: "Internasjonalt farvann" })).toBeChecked();
});

it("beholder uuid og åpnet redigerer for gjenstående arbeidsgiver", () => {
  const les = vis(
    <EditerbartElementListeRHF
      {...liste}
      flereRedigeringsknapper
      feltNavn="arbeidsforholdUtland"
      redigererKomponent={Utland}
    />,
    {
      arbeidsforholdUtland: [{ uuid: "a" }, { uuid: "b" }],
    },
  );
  klikk("Rediger", 1);
  klikk("Slett");
  fyllInn("Navn på virksomheten", "Firma");
  expect(les("arbeidsforholdUtland.0")).toMatchObject({ uuid: "b", navn: "Firma" });
  expect(les("arbeidsforholdUtland.0")).not.toHaveProperty("id");
  expect(les("arbeidsforholdUtland.1")).toBeUndefined();
});

it("legger til og fjerner tom plass for norsk arbeidsgiver uten å endre organisasjonsnummer", () => {
  const les = vis(
    <ArbeidsforholdNorgeListeRHF
      feltNavn="juridiskArbeidsgiverNorge.ekstraArbeidsgivere"
      redigerbart
      leggTilTekst="Legg til"
      tittelTekst="Arbeidsgiver"
      defaultElement={null}
      findOrganisasjon={() => undefined}
      hentOrganisasjon={vi.fn()}
      elementerInneholderOrg={() => false}
      saksnummer="MEL-1"
      tittelIkon={() => null}
    />,
    { juridiskArbeidsgiverNorge: { ekstraArbeidsgivere: ["123456789"] } },
  );
  klikk("Legg til");
  expect(les("juridiskArbeidsgiverNorge.ekstraArbeidsgivere")).toEqual(["123456789", null]);
  klikk("Slett", 1);
  expect(les("juridiskArbeidsgiverNorge.ekstraArbeidsgivere")).toEqual(["123456789"]);
});

it("begrenser adressen til fire linjer og sletter representanten uten å endre søknadslandet", async () => {
  const les = vis(<RepresentantIUtlandetRHF redigerbart />, {
    representantIUtlandet: null,
    soknadsland: { landkoder: ["CA"] },
  });
  klikk("Legg til arbeidssted/representant");
  await screen.findByPlaceholderText("Adresselinje 1");
  fyllInn("Navn på arbeidssted/skip/innretning", "Kontoret");
  fyllInn("Adresselinje 2", "Toronto");
  klikk("Legg til adresselinje");
  expect(screen.queryByRole("button", { name: "Legg til adresselinje" })).toBeNull();
  klikk("Slett", 1);
  expect(les("representantIUtlandet.adresselinjer")).toEqual(["Toronto", "", ""]);
  klikk("Lagre");
  await waitFor(() => expect(screen.getByRole("button", { name: "Rediger" })).toBeVisible());
  klikk("Slett");
  expect(les()).toEqual({ representantIUtlandet: null, soknadsland: { landkoder: ["CA"] } });
});

it("viser meldingen fra søknadens adressevalidering på arbeidsstedets postnummer", async () => {
  const feltNavn = "arbeidPaaLand.fysiskeArbeidssteder";
  const { trigger } = visSkjema(
    <EditerbartElementListeRHF {...liste} feltNavn={feltNavn} redigererKomponent={Land} />,
    {
      arbeidPaaLand: { fysiskeArbeidssteder: [{ virksomhetNavn: "Kontor", adresse: { postnummer: "1".repeat(26) } }] },
    },
    true,
  );
  klikk("Rediger");
  await act(async () => {
    await trigger(`${feltNavn}.0.adresse.postnummer`);
  });
  expect(screen.getByText(/Postnummer kan ikke være lenger enn 25 tegn/)).toBeVisible();
});
