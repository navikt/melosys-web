import { expect, Locator, Page } from "@playwright/test";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

export const MENYPUNKT = {
  FAMILIE: "Familieforhold",
  ARBEIDSSTEDER: "Arbeidssted(er)",
  ARBEIDSGIVER_OG_VIRKSOMHET: "Arbeidsgiver/virksomhet",
} as const;

export type Menypunkt = (typeof MENYPUNKT)[keyof typeof MENYPUNKT];

/**
 * Page Object for redigering av arbeidssteder og arbeidsgiver/virksomhet i menypanelet (saksopplysninger til venstre)
 * i en behandling. Menypanelet autolagrer mottatte opplysninger ved hver gyldige endring.
 *
 * Felt med samme navn i flere elementer i samme liste velges med `nr` (0-basert, i visningsrekkefølge).
 */
export class MenypanelArbeidsstederPage {
  constructor(readonly page: Page) {}

  private get panel(): Locator {
    return this.page.locator("form#soknad div.panel");
  }

  private seksjon(tittel: string): Locator {
    return this.panel
      .locator(".editerbart__element")
      .filter({ has: this.page.getByRole("heading", { name: tittel, exact: true, level: 3 }) });
  }

  private landvelger(label: string, nr: number): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.landfelt(label, nr));
  }

  private landfelt(label: string, nr: number): Locator {
    return this.panel.getByRole("combobox", { name: label, exact: true }).nth(nr);
  }

  /**
   * Gå til behandlingen og vent til stegene er lastet. Menypanelet tegnes på nytt når behandlingen er lastet,
   * så et menyvalg før det blir nullstilt.
   */
  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(this.page.locator(".stegFane--aktiv"), "Behandlingen ble ikke lastet").toBeVisible();
  }

  async åpne(menypunkt: Menypunkt): Promise<void> {
    await this.page.getByRole("button", { name: menypunkt, exact: true }).click();
    await expect(this.panel, `Fant ikke menypunktet ${menypunkt}`).toHaveAttribute("id", menypunkt);
  }

  /**
   * Klikk på «Legg til …»-knappen. Samme tekst kan finnes i flere seksjoner, så velg med `nr`.
   */
  async leggTil(knappetekst: string, nr = 0): Promise<void> {
    await this.panel.getByRole("button", { name: knappetekst, exact: true }).nth(nr).click();
  }

  async fyllInn(label: string, verdi: string, nr = 0): Promise<void> {
    await this.panel.getByRole("textbox", { name: label, exact: true }).nth(nr).fill(verdi);
  }

  async fyllInnAdresselinje(linje: number, verdi: string): Promise<void> {
    await this.panel.getByPlaceholder(`Adresselinje ${linje}`, { exact: true }).fill(verdi);
  }

  async slett(seksjon: string, navn = "Slett", nr = 0) {
    await this.seksjon(seksjon).getByRole("button", { name: navn, exact: true }).nth(nr).click();
  }

  async verifiserPostnummerfeil() {
    await expect(this.panel.getByText(/Postnummer kan ikke være lenger enn 25 tegn/)).toBeVisible();
  }

  async verifiserTomAdresselinje(linje: number) {
    await expect(this.panel.getByPlaceholder(`Adresselinje ${linje}`, { exact: true })).toHaveValue("");
  }

  async velgRadio(spørsmål: string, svar: string, nr = 0): Promise<void> {
    await this.panel
      .getByRole("radiogroup", { name: spørsmål, exact: true })
      .nth(nr)
      .getByRole("radio", { name: svar, exact: true })
      .check();
  }

  /**
   * Skriv starten av landnavnet, verifiser at autocomplete fyller inn resten og velg med Enter
   */
  async velgLand(label: string, land: string, søketekst: string, nr = 0): Promise<void> {
    await this.landvelger(label, nr).velgMedAutocomplete(land, søketekst);
  }

  async verifiserLand(label: string, land: string, nr = 0): Promise<void> {
    await this.landvelger(label, nr).verifiserValgt(land);
  }

  async verifiserLandvelgerAktiv(label: string, aktiv: boolean, nr = 0): Promise<void> {
    const felt = this.landfelt(label, nr);
    await (aktiv
      ? expect(felt, `${label} skal kunne endres`).toBeEnabled()
      : expect(felt, `${label} skal ikke kunne endres`).toBeDisabled());
  }

  async lagre(seksjon: string): Promise<void> {
    await this.seksjon(seksjon).getByRole("button", { name: "Lagre", exact: true }).click();
    await expect(
      this.seksjon(seksjon).getByRole("button", { name: "Lagre", exact: true }),
      `${seksjon} ble ikke lagret`,
    ).toHaveCount(0);
  }

  async rediger(seksjon: string): Promise<void> {
    await this.seksjon(seksjon).getByRole("button", { name: "Rediger", exact: true }).click();
    await expect(
      this.seksjon(seksjon).getByRole("button", { name: "Lagre", exact: true }),
      `${seksjon} ble ikke åpnet for redigering`,
    ).toBeVisible();
  }

  /**
   * Verifiser at seksjonen viser teksten etter lagring
   */
  async verifiserVisning(seksjon: string, tekst: string, exact = false): Promise<void> {
    await expect(this.seksjon(seksjon).getByText(tekst, { exact }), `${seksjon} viser ikke «${tekst}»`).toBeVisible();
  }
}
