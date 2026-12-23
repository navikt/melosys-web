import { expect, Locator, Page } from "@playwright/test";
import { UI_TEXTS } from "../../config/ui-texts";

/**
 * Page Object for stegflyten i EU/EØS Arbeid kun i Norge
 * (Inngang, Yrkessituasjon, Virksomhet, Vedtak og, med forskuddsfakturering, Periode og Trygdeavgift).
 */
export class EosArbeidKunNorgePage {
  constructor(readonly page: Page) {}

  private get aktivtSteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get stegTittel(): Locator {
    return this.aktivtSteg.locator("h1.stegvelgertittel");
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(this.page.locator(".informasjonlinje"), "Fant ikke behandlingssiden").toBeVisible();
  }

  async verifiserStegTittel(tittel: string): Promise<void> {
    await expect(this.stegTittel, "Feil steg-tittel").toHaveText(tittel);
  }

  async bekreftOgFortsett(nesteStegTittel: string): Promise<void> {
    const knapp = this.aktivtSteg.getByRole("button", { name: UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT });
    await expect(knapp, `"${UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT}" er ikke aktiv`).toBeEnabled();
    await knapp.click();
    await this.verifiserStegTittel(nesteStegTittel);
  }

  async verifiserStegliste(forventedeSteg: string[]): Promise<void> {
    await expect(this.page.locator(".stegIkon"), "Feil steg i stegvelgeren").toHaveText(forventedeSteg);
  }

  async velgLovvalgsbestemmelse(bestemmelse: string): Promise<void> {
    await this.aktivtSteg
      .getByRole("combobox", { name: "Velg en lovvalgsbestemmelse" })
      .selectOption({ label: bestemmelse });
  }

  async verifiserLovvalgsperiode(periode: string): Promise<void> {
    await expect(this.aktivtSteg.getByText(periode, { exact: true }), "Fant ikke lovvalgsperioden").toBeVisible();
  }

  async skrivBegrunnelse(tekst: string): Promise<void> {
    await this.skrivFritekst("Fritekst til begrunnelse", tekst);
  }

  async skrivFritekstOmTrygdeavgift(tekst: string): Promise<void> {
    await this.skrivFritekst("Fritekst til avsnitt om trygdeavgift", tekst);
  }

  // Editoren har ikke label-kobling, så vi finner første editor etter feltets label.
  private async skrivFritekst(label: string, tekst: string): Promise<void> {
    await this.aktivtSteg
      .getByText(label, { exact: true })
      .locator("xpath=following::div[contains(@class,'ql-editor')][1]")
      .fill(tekst);
  }

  async fattVedtak(): Promise<void> {
    const knapp = this.aktivtSteg.getByRole("button", { name: "Fatt vedtak" });
    await expect(knapp, `"Fatt vedtak" er ikke aktiv`).toBeEnabled();
    await knapp.click();
    await expect(this.page.getByRole("heading", { name: UI_TEXTS.HEADINGS.MINE_OPPGAVER })).toBeVisible();
  }

  async velgLovvalgsbestemmelseIPeriodesteget(bestemmelse: string): Promise<void> {
    await this.aktivtSteg
      .getByRole("radiogroup", { name: "Velg en lovvalgsbestemmelse" })
      .getByRole("radio", { name: bestemmelse })
      .check();
  }

  async velgSkattepliktig(erSkattepliktig: boolean): Promise<void> {
    const radio = this.aktivtSteg
      .getByRole("radiogroup", { name: "Skattepliktig" })
      .getByRole("radio", { name: erSkattepliktig ? "Ja" : "Nei" });
    await radio.check();
    await expect(radio, "Skattepliktig ble ikke valgt").toBeChecked();
  }

  async leggInnArbeidsinntektOgVentPåBeregning(bruttoinntekt: string): Promise<void> {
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

  async verifiserBrev(brev: string[]): Promise<void> {
    for (const tittel of brev) {
      await expect(this.aktivtSteg.getByRole("link", { name: tittel }), `Fant ikke brevet "${tittel}"`).toBeVisible();
    }
  }
}
