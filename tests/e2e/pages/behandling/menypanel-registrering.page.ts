import { expect, Page } from "@playwright/test";

export class MenypanelRegistreringPage {
  constructor(private readonly page: Page) {}

  async visPersonopplysninger(url: string) {
    await this.page.goto(url);
    await expect(this.page.getByRole("heading", { name: "Personopplysninger" })).toBeVisible();
    await expect(this.page.getByRole("cell", { name: /bosted gata 3 42/ })).toBeVisible();
    await expect(this.page.getByRole("button", { name: "Oppdater registeropplysninger" })).toHaveCount(0);
  }
}
