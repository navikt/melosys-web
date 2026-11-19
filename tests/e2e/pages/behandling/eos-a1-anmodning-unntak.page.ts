import { expect, Locator, Page } from "@playwright/test";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

/**
 * Page Object for unntaksregistrering av A1 / anmodning om unntak på papir (EU/EØS)
 */
export class EosA1AnmodningUnntakPage {
  constructor(readonly page: Page) {}

  private get aktivtSteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  get avsenderland(): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.aktivtSteg.getByRole("combobox", { name: "Avsenderland" }));
  }

  get lovvalgsland(): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.aktivtSteg.getByRole("combobox", { name: "Lovvalgsland" }));
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await this.verifiserSteg("Oppgi opplysninger fra attesten");
  }

  async verifiserSteg(tittel: string): Promise<void> {
    await expect(
      this.aktivtSteg.getByRole("heading", { level: 1, name: tittel }),
      `Forventet å stå på steget «${tittel}»`,
    ).toBeVisible();
  }

  async bekreftOgFortsett(): Promise<void> {
    await this.aktivtSteg.getByRole("button", { name: "Bekreft og fortsett", exact: true }).click();
  }
}
