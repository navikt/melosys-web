import { expect, Page } from "@playwright/test";
import { EosArbeidFlereLandPage } from "./eos-arbeid-flere-land.page";

/**
 * Page Object for EU/EØS Utsendt arbeidstaker, fra «Vurdering arbeidstaker» til vedtak.
 * Stegnavigasjon, trygdeavgift og «Fatt vedtak» arves fra `EosArbeidFlereLandPage`.
 */
export class EosUtsendtArbeidstakerPage extends EosArbeidFlereLandPage {
  constructor(page: Page) {
    super(page);
  }

  private get aktivtStegLocator() {
    return this.page.locator(".stegFane--aktiv");
  }

  async forkortPeriode(sluttdato: string): Promise<void> {
    await this.aktivtStegLocator.getByRole("checkbox", { name: "Lovvalget innvilges for en kortere periode" }).check();
    const felt = this.aktivtStegLocator.getByRole("textbox", { name: "Sluttdato" });
    await felt.fill(sluttdato);
    await felt.press("Tab");
  }

  async velgInnvilgelseMedBestemmelse(bestemmelse: string): Promise<void> {
    await this.aktivtStegLocator.getByRole("radio", { name: "Ja, jeg vil innvilge søknaden" }).check();
    await this.aktivtStegLocator
      .getByRole("combobox", { name: "Velg bestemmelse" })
      .selectOption({ label: bestemmelse });
  }

  async velgOrienteringsbrevTilArbeidsgiver(): Promise<void> {
    const avkrysning = this.aktivtStegLocator.getByRole("checkbox", {
      name: "Send orienteringsbrev til arbeidsgiver/virksomhet",
    });
    await avkrysning.check();
    await expect(avkrysning, "Orienteringsbrev til arbeidsgiver skal være valgt").toBeChecked();
  }

  async skrivFritekst(tekst: string): Promise<void> {
    await this.aktivtStegLocator.getByRole("textbox", { name: "Fritekstfelt til begrunnelse" }).fill(tekst);
  }
}
