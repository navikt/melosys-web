import { expect, Page } from "@playwright/test";
import { EosArbeidFlereLandPage } from "./eos-arbeid-flere-land.page";

/**
 * Page Object for godkjenning av utpeking av Norge (EU/EØS, mottatt A003), fra «Virksomhet» til vedtak.
 * Stegnavigasjon, dokumentliste og «Fatt vedtak» arves fra `EosArbeidFlereLandPage`.
 */
export class EosGodkjennUtpekingNorgePage extends EosArbeidFlereLandPage {
  constructor(page: Page) {
    super(page);
  }

  private get aktivtStegLocator() {
    return this.page.locator(".stegFane--aktiv");
  }

  async velgVirksomhet(navn: string): Promise<void> {
    await this.aktivtStegLocator.getByRole("checkbox", { name: navn, exact: true }).check();
  }

  async velgLovvalgsbeslutning(valg: "Godkjenn" | "Ikke godkjenn"): Promise<void> {
    await this.aktivtStegLocator
      .getByRole("radiogroup", { name: "Skal lovvalget godkjennes?" })
      .getByRole("radio", { name: valg, exact: true })
      .check();
  }

  async skrivFritekst(tekst: string): Promise<void> {
    await this.aktivtStegLocator.getByRole("textbox", { name: "Fritekstfelt til begrunnelse" }).fill(tekst);
  }

  async verifiserSedFritekstVises(synlig: boolean): Promise<void> {
    await expect(
      this.aktivtStegLocator.getByRole("textbox", { name: "Ytterligere informasjon til SED (valgfri)" }),
      synlig ? "Fritekst til SED skal vises" : "Fritekst til SED skal ikke vises",
    ).toHaveCount(synlig ? 1 : 0);
  }
}
