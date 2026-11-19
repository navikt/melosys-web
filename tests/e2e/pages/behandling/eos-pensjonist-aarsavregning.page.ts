import { expect, Locator, Page } from "@playwright/test";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

/**
 * Page Object for årsavregningssteget for EU/EØS pensjonist, der Norge dekker helseutgifter.
 */
export class EosPensjonistAarsavregningPage {
  constructor(readonly page: Page) {}

  private get aktivtSteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(
      this.aktivtSteg.getByRole("heading", { name: "Årsavregning", level: 1 }),
      "Årsavregningssteget ble ikke vist",
    ).toBeVisible();
  }

  async verifiserValgtÅr(år: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("combobox", { name: "År" }), `År ${år} skal være valgt`).toHaveValue(år);
  }

  /** Fyll inn fom/tom for periode nr. `nr` (1-basert) der Norge dekker helseutgifter */
  async fyllHelseutgiftperiode(nr: number, fom: string, tom: string): Promise<void> {
    const fomFelt = this.aktivtSteg.getByRole("textbox", { name: "Periode Norge dekker helseutgifter" }).nth(nr - 1);
    const tomFelt = fomFelt.locator("xpath=following::input[1]");
    await fomFelt.fill(fom);
    await fomFelt.press("Tab");
    await tomFelt.fill(tom);
    await tomFelt.press("Tab");
    await expect(fomFelt, `Fra og med for periode ${nr}`).toHaveValue(fom);
    await expect(tomFelt, `Til og med for periode ${nr}`).toHaveValue(tom);
  }

  /** Første periode har synlig label «Bostedsland», de neste bare aria-label «Bostedsland periode N» */
  bostedsland(nr: number): SingleSelectComponent {
    const navn = nr === 1 ? "Bostedsland" : `Bostedsland periode ${nr}`;
    return new SingleSelectComponent(this.page, this.aktivtSteg.getByRole("combobox", { name: navn, exact: true }));
  }
}
