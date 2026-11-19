import { expect, Locator, Page } from "@playwright/test";

/**
 * Component object for felles `SingleSelect` (Aksel Combobox med enkeltvalg og autocomplete).
 */
export class SingleSelectComponent {
  constructor(
    private readonly page: Page,
    private readonly combobox: Locator,
  ) {}

  private async liste(): Promise<Locator> {
    const listeId = await this.combobox.getAttribute("aria-controls");
    return this.page.locator(`[id="${listeId}"]`);
  }

  /**
   * Se `MultiSelectComponent`: vent en macrotask etter at listen er åpnet, slik at Aksel rekker å registrere
   * «klikk utenfor»-lytteren.
   */
  private async ventTilListenErKlar(): Promise<void> {
    await this.page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
  }

  /**
   * Skriv starten av verdien, verifiser at autocomplete fyller inn resten og velg med Enter
   */
  async velgMedAutocomplete(verdi: string, søketekst: string): Promise<void> {
    await this.combobox.clear();
    await this.combobox.pressSequentially(søketekst);
    await this.ventTilListenErKlar();
    await expect(this.combobox).toHaveValue(verdi);
    await this.combobox.press("Enter");
    await this.verifiserValgt(verdi);
  }

  async verifiserValgt(verdi: string): Promise<void> {
    const valgt = (await this.liste()).getByRole("option", { selected: true, includeHidden: true });
    await expect(valgt).toHaveCount(1);
    await expect(valgt).toHaveText(verdi);
  }
}
