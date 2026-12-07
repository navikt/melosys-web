import { expect, Locator, Page } from "@playwright/test";
import { UI_TEXTS } from "../../config/ui-texts";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

/**
 * Page Object for stegflyten i EU/EØS Arbeid i flere land (artikkel 13), fra Inngang til vedtak.
 */
export class EosArbeidFlereLandPage {
  constructor(readonly page: Page) {}

  private get aktivtSteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  get bostedsland(): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.aktivtSteg.getByRole("combobox", { name: "Bostedsland" }));
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(this.page.locator(".informasjonlinje"), "Fant ikke behandlingssiden").toBeVisible();
  }

  async verifiserStegTittel(tittel: string): Promise<void> {
    await expect(this.aktivtSteg.locator("h1.stegvelgertittel"), "Feil steg-tittel").toHaveText(tittel);
  }

  async verifiserStegliste(forventedeSteg: string[]): Promise<void> {
    await expect(this.page.locator(".stegIkon"), "Feil steg i stegvelgeren").toHaveText(forventedeSteg);
  }

  async bekreftOgFortsett(nesteStegTittel: string): Promise<void> {
    const knapp = this.aktivtSteg.getByRole("button", { name: UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT });
    await expect(knapp, `"${UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT}" er ikke aktiv`).toBeEnabled();
    await knapp.click();
    await this.verifiserStegTittel(nesteStegTittel);
  }

  async velgAktivitetINorge(valg: "25% eller mer" | "Mindre enn 25%"): Promise<void> {
    await this.aktivtSteg.getByRole("radio", { name: valg }).check();
  }

  async verifiserTekst(tekst: string): Promise<void> {
    await expect(this.aktivtSteg.getByText(tekst, { exact: true }), `Fant ikke "${tekst}"`).toBeVisible();
  }

  async verifiserIkkeTekst(tekst: string): Promise<void> {
    await expect(this.aktivtSteg.getByText(tekst, { exact: true }), `"${tekst}" skal ikke vises`).toHaveCount(0);
  }

  async leggInnArbeidsinntektIkkeSkattepliktig(bruttoinntekt: string): Promise<void> {
    await this.aktivtSteg
      .getByRole("radiogroup", { name: "Skattepliktig" })
      .getByRole("radio", { name: "Nei" })
      .check();
    await this.aktivtSteg.getByRole("combobox", { name: "Inntektskilde" }).selectOption({ label: "Arbeidsinntekt" });
    const felt = this.aktivtSteg.getByRole("textbox", { name: "Bruttoinntekt" });
    await felt.fill(bruttoinntekt);
    await felt.press("Tab");
    await expect(
      this.aktivtSteg.getByRole("heading", { name: "Foreløpig beregnet trygdeavgift" }),
      "Trygdeavgiften ble ikke beregnet",
    ).toBeVisible();
  }

  async verifiserBeregnetAvgift(rad: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("row", { name: rad }), "Fant ikke beregnet trygdeavgift").toBeVisible();
  }

  async gåTilSteg(steg: string): Promise<void> {
    await this.page.locator(".stegIkon").filter({ hasText: steg }).click();
  }

  async verifiserValgForKorterePeriode(): Promise<void> {
    await expect(
      this.aktivtSteg.getByRole("checkbox", { name: /Lovvalget innvilges for en kortere periode/ }),
      "Fant ikke valget for kortere periode",
    ).toBeVisible();
  }

  async verifiserMenypunkt(navn: string, synlig: boolean): Promise<void> {
    const menypunkt = this.page.locator(".menypanel").getByText(navn, { exact: true });
    await expect(menypunkt, `Menypunktet "${navn}" ${synlig ? "mangler" : "skal ikke vises"}`).toHaveCount(
      synlig ? 1 : 0,
    );
  }

  async skrivBegrunnelse(tekst: string): Promise<void> {
    await this.aktivtSteg.getByRole("textbox", { name: "Fritekst til begrunnelse" }).fill(tekst);
  }

  async fattVedtak(): Promise<void> {
    const knapp = this.aktivtSteg.getByRole("button", { name: "Fatt vedtak" });
    await expect(knapp, `"Fatt vedtak" er ikke aktiv`).toBeEnabled();
    await knapp.click();
    await expect(this.page.getByRole("heading", { name: UI_TEXTS.HEADINGS.MINE_OPPGAVER })).toBeVisible();
  }

  async velgBostedAnnetLand(): Promise<void> {
    await this.aktivtSteg
      .getByRole("radiogroup", { name: "Velg bostedsland/sentrum for livsinteresser" })
      .getByRole("radio", { name: "Annet", exact: true })
      .check();
  }

  /** Landvelgeren i «Utpek land» har skjult label */
  get lovvalgsland(): SingleSelectComponent {
    return new SingleSelectComponent(
      this.page,
      this.aktivtSteg.getByRole("combobox", { name: "Velg lovvalgsland", exact: true }),
    );
  }

  /** «Velg land:» i vurdering av 13.1 b og 13.2 b, når søkeren skal omfattes av et annet land enn Norge */
  get omfattesILand(): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.aktivtSteg.getByRole("combobox", { name: "Velg land:" }));
  }

  forretningssted(virksomhet: string): SingleSelectComponent {
    return new SingleSelectComponent(
      this.page,
      this.aktivtSteg
        .getByRole("group", { name: virksomhet, exact: true })
        .getByRole("combobox", { name: "Har forretningssted i" }),
    );
  }

  async velgInteressesenter(valg: "Norge" | "Annet"): Promise<void> {
    await this.aktivtSteg
      .getByRole("radiogroup", { name: "I hvilket land har virksomheten sitt interessesenter?" })
      .getByRole("radio", { name: valg, exact: true })
      .check();
  }

  async velgArtikkel13_1b(artikkel: string): Promise<void> {
    await this.aktivtSteg.getByRole("combobox", { name: "Velg...", exact: true }).selectOption({ label: artikkel });
  }

  async velgLandSøkerenOmfattesI(valg: "Norge" | "Annet"): Promise<void> {
    await this.aktivtSteg
      .getByRole("radiogroup", { name: "Landet søkeren skal omfattes i:" })
      .getByRole("radio", { name: valg, exact: true })
      .check();
  }

  async kryssAvBegrunnelse(begrunnelse: string): Promise<void> {
    await this.aktivtSteg
      .getByRole("group", { name: "Legg til begrunnelse" })
      .getByRole("checkbox", { name: begrunnelse, exact: true })
      .check();
  }

  /** Fyller et fritekstfelt i «Videresending av søknad» og flytter fokus ut, slik at valideringen vises */
  async skrivVideresendTekst(
    felt: "Fritekst til orienteringsbrev" | "Ytterligere informasjon (valgfritt)",
    tekst: string,
  ): Promise<void> {
    const tekstfelt = this.aktivtSteg.getByRole("textbox", { name: felt });
    await tekstfelt.fill(tekst);
    await tekstfelt.blur();
  }

  get mottakerinstitusjon(): Locator {
    return this.aktivtSteg.getByRole("combobox", { name: "Velg utenlandsk institusjon som skal motta SED" });
  }

  async velgMottakerinstitusjon(navn: string): Promise<void> {
    await this.mottakerinstitusjon.selectOption({ label: navn });
  }

  async verifiserValgtMottakerinstitusjon(id: string): Promise<void> {
    await expect(this.mottakerinstitusjon, "Feil valgt mottakerinstitusjon").toHaveValue(id);
  }

  private get videresendKnapp(): Locator {
    return this.aktivtSteg.getByRole("button", { name: "Videresend søknad" });
  }

  async verifiserKanVideresende(kan: boolean): Promise<void> {
    if (kan) {
      await expect(this.videresendKnapp, `"Videresend søknad" er ikke aktiv`).toBeEnabled();
    } else {
      await expect(this.videresendKnapp, `"Videresend søknad" skal ikke være aktiv`).toBeDisabled();
    }
  }

  async videresend(): Promise<void> {
    await this.verifiserKanVideresende(true);
    await this.videresendKnapp.click();
  }

  /** Velgeren per land i «Utpek land» og vedtak etter artikkel 13 */
  institusjonsvelger(land: string): Locator {
    return this.aktivtSteg.getByRole("combobox", { name: `Velg institusjon i ${land} som skal motta SED` });
  }

  async velgInstitusjon(land: string, navn: string): Promise<void> {
    await this.institusjonsvelger(land).selectOption({ label: navn });
  }

  async verifiserValgtInstitusjon(land: string, id: string): Promise<void> {
    await expect(this.institusjonsvelger(land), `Feil valgt institusjon i ${land}`).toHaveValue(id);
  }

  async verifiserIngenInstitusjonsvelger(): Promise<void> {
    await expect(
      this.aktivtSteg.getByRole("combobox", { name: /som skal motta SED/ }),
      "Institusjonsvelger skal ikke vises",
    ).toHaveCount(0);
  }

  async verifiserKanFatteVedtak(kan: boolean): Promise<void> {
    const knapp = this.aktivtSteg.getByRole("button", { name: "Fatt vedtak" });
    if (kan) {
      await expect(knapp, `"Fatt vedtak" er ikke aktiv`).toBeEnabled();
    } else {
      await expect(knapp, `"Fatt vedtak" skal ikke være aktiv`).toBeDisabled();
    }
  }

  async skrivTekst(
    felt: "Ytterligere informasjon til SED (valgfri)" | "Fritekst til orienteringsbrev",
    tekst: string,
  ): Promise<void> {
    await this.aktivtSteg.getByRole("textbox", { name: felt }).fill(tekst);
  }

  /** Krysser av for kortere periode og setter datoene (dd.mm.åååå) */
  async forkortPeriode(
    valg: "Lovvalget innvilges for en kortere periode" | "Utpekingen gjelder for en kortere periode",
    sluttdato: string,
    startdato?: string,
  ): Promise<void> {
    await this.velgKorterePeriode(valg, true);
    if (startdato) {
      const start = this.aktivtSteg.getByRole("textbox", { name: "Startdato" });
      await start.fill(startdato);
      await start.press("Tab");
    }
    const felt = this.aktivtSteg.getByRole("textbox", { name: "Sluttdato" });
    await felt.fill(sluttdato);
    await felt.press("Tab");
  }

  async velgKorterePeriode(
    valg: "Lovvalget innvilges for en kortere periode" | "Utpekingen gjelder for en kortere periode",
    kortere: boolean,
  ): Promise<void> {
    await this.aktivtSteg.getByRole("checkbox", { name: valg }).setChecked(kortere);
  }

  private get dokumentlenker(): Locator {
    return this.aktivtSteg.getByRole("table").locator("tbody tr td:nth-child(1)");
  }

  async verifiserDokumenter(navn: string[]): Promise<void> {
    await expect(this.dokumentlenker, "Feil dokumenter i forhåndsvisningen").toHaveText(navn);
  }

  async verifiserIngenDokumenter(): Promise<void> {
    await expect(this.aktivtSteg.getByRole("table"), "Forhåndsvisningen skal ikke vises").toHaveCount(0);
  }

  async forhåndsvis(dokument: string): Promise<void> {
    await this.dokumentlenker.getByRole("link", { name: dokument }).click();
  }

  async velgGrunnForNyttVedtak(grunn: string): Promise<void> {
    await this.aktivtSteg.getByRole("combobox", { name: /Oppgi grunn for nytt vedtak/ }).selectOption({ label: grunn });
  }

  async kryssAvMarginaltArbeid(land: string): Promise<void> {
    await this.aktivtSteg
      .getByRole("group", { name: "Kryss av for land hvor det utføres marginalt arbeid (> 5%)" })
      .getByRole("checkbox", { name: land })
      .check();
  }
}
