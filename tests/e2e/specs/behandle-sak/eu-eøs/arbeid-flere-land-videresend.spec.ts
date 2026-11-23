import { test, expect } from "../../../recording/fixtures";
import { EosArbeidFlereLandPage } from "../../../pages/behandling/eos-arbeid-flere-land.page";
import { EuEosArbeidFlereLandMock, mockEuEosArbeidFlereLand } from "../../../mocks/euEosArbeidFlereLandMock";

/**
 * E2E-test for steget «Videresending av søknad» i en EU/EØS-behandling «Arbeid i flere land»
 * der bostedslandet er Sverige.
 *
 * Testene verifiserer at fritekstene og mottakerinstitusjonen sendes ved videresending, at for lange tekster
 * gir feilmelding og stopper videresendingen, og at institusjon må velges når Sverige har flere.
 *
 * All backend-kommunikasjon er mocket med page.route (se mocks/euEosArbeidFlereLandMock.ts).
 */

const STEG = {
  INNGANG: "Kontroller inngangsvilkår",
  BOSTED: "Vurder bosted («sentrum for livsinteresser»)",
  VIDERESENDING: "Videresending av søknad",
};

const FELT = {
  ORIENTERINGSBREV: "Fritekst til orienteringsbrev",
  YTTERLIGERE_INFORMASJON: "Ytterligere informasjon (valgfritt)",
} as const;

const BEGRUNNELSE = "Familien bor ikke i Norge";

const INSTITUSJONER = {
  FORSAKRINGSKASSAN: { id: "SE:ACC12600", navn: "The Swedish Social Insurance Agency", landkode: "SE" },
  SKATTEVERKET: { id: "SE:ACC12700", navn: "Swedish Tax Agency", landkode: "SE" },
};

test.describe("EU/EØS Arbeid i flere land - Videresend", () => {
  let mock: EuEosArbeidFlereLandMock;
  let behandling: EosArbeidFlereLandPage;

  const gåTilVideresending = async (page: Parameters<typeof mockEuEosArbeidFlereLand>[0]) => {
    behandling = new EosArbeidFlereLandPage(page);
    await behandling.goto(mock.url);
    await behandling.verifiserStegTittel(STEG.INNGANG);
    await behandling.bekreftOgFortsett(STEG.BOSTED);
    await behandling.velgBostedAnnetLand();
    await behandling.bostedsland.velgMedAutocomplete("Sverige (SE)", "Sver");
    await behandling.kryssAvBegrunnelse(BEGRUNNELSE);
    await behandling.bekreftOgFortsett(STEG.VIDERESENDING);
  };

  test.afterEach(() => {
    expect(mock.ikkeMockedeKall, "Kall uten mock").toEqual([]);
  });

  test("videresender med fritekster og eneste institusjon valgt automatisk", async ({ page }) => {
    mock = await mockEuEosArbeidFlereLand(page);
    await gåTilVideresending(page);

    await behandling.verifiserValgtMottakerinstitusjon(INSTITUSJONER.FORSAKRINGSKASSAN.id);
    await behandling.skrivVideresendTekst(FELT.ORIENTERINGSBREV, "Søknaden er sendt til Sverige.");
    await behandling.skrivVideresendTekst(FELT.YTTERLIGERE_INFORMASJON, "Bor i Sverige.");
    await behandling.videresend();

    await expect
      .poll(() => mock.videresendKall, { message: "Body i henlegg-videresend" })
      .toEqual([
        {
          mottakerinstitusjon: INSTITUSJONER.FORSAKRINGSKASSAN.id,
          fritekst: "Søknaden er sendt til Sverige.",
          ytterligereInformasjonSed: "Bor i Sverige.",
          a008Formaal: "arbeid_flere_land",
          vedlegg: [],
        },
      ]);
  });

  test("viser feilmelding og stopper videresending når tekstene er for lange", async ({ page }) => {
    mock = await mockEuEosArbeidFlereLand(page);
    await gåTilVideresending(page);

    await behandling.skrivVideresendTekst(FELT.YTTERLIGERE_INFORMASJON, "a".repeat(501));
    await behandling.verifiserTekst("Du kan ikke skrive mer enn 500 tegn");
    await behandling.verifiserKanVideresende(false);

    await behandling.skrivVideresendTekst(FELT.YTTERLIGERE_INFORMASJON, "a".repeat(500));
    await behandling.verifiserIkkeTekst("Du kan ikke skrive mer enn 500 tegn");
    await behandling.verifiserKanVideresende(true);

    await behandling.skrivVideresendTekst(FELT.ORIENTERINGSBREV, "a".repeat(4001));
    await behandling.verifiserTekst("Du kan ikke skrive mer enn 4000 tegn");
    await behandling.verifiserKanVideresende(false);

    expect(mock.videresendKall, "Skal ikke ha videresendt").toEqual([]);
  });

  test("må velge institusjon når Sverige har flere", async ({ page }) => {
    mock = await mockEuEosArbeidFlereLand(page, {
      mottakerinstitusjoner: [INSTITUSJONER.FORSAKRINGSKASSAN, INSTITUSJONER.SKATTEVERKET],
    });
    await gåTilVideresending(page);

    await behandling.verifiserValgtMottakerinstitusjon("");
    await behandling.verifiserKanVideresende(false);

    await behandling.velgMottakerinstitusjon(INSTITUSJONER.SKATTEVERKET.navn);
    await behandling.videresend();

    await expect
      .poll(() => mock.videresendKall, { message: "Body i henlegg-videresend" })
      .toEqual([
        {
          mottakerinstitusjon: INSTITUSJONER.SKATTEVERKET.id,
          fritekst: "",
          ytterligereInformasjonSed: "",
          a008Formaal: "arbeid_flere_land",
          vedlegg: [],
        },
      ]);
  });
});
