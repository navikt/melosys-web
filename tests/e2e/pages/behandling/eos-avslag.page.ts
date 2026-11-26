import { expect, Locator, Page } from "@playwright/test";
import { EosVilkaarPage } from "./eos-vilkaar.page";
import { UI_TEXTS } from "../../config/ui-texts";

/**
 * Page Object for steget «Avslag» (EU/EØS, avslag etter art. 12 og 16.1).
 * Navigasjon i vilkårsstegene arves fra `EosVilkaarPage`.
 */
export class EosAvslagPage extends EosVilkaarPage {
  constructor(page: Page) {
    super(page);
  }

  private get avslagssteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get fritekst(): Locator {
    return this.avslagssteg.getByRole("textbox", { name: "Fritekst til begrunnelse" });
  }

  private get kopiTilArbeidsgiver(): Locator {
    return this.avslagssteg.getByRole("checkbox", { name: "Send orienteringsbrev til arbeidsgiver/virksomhet" });
  }

  private get grunnForNyttVedtak(): Locator {
    return this.avslagssteg.getByRole("combobox", { name: /Oppgi grunn for nytt vedtak/ });
  }

  private get fattVedtakKnapp(): Locator {
    return this.avslagssteg.getByRole("button", { name: "Fatt vedtak" });
  }

  async verifiserAvslagssteg(): Promise<void> {
    await expect(
      this.avslagssteg.getByRole("heading", { name: "Avslag", exact: true }),
      "Fant ikke steget «Avslag»",
    ).toBeVisible();
  }

  async verifiserBegrunnelse(tekst: string): Promise<void> {
    await expect(this.avslagssteg.getByText(tekst), `Fant ikke begrunnelsen «${tekst}»`).toBeVisible();
  }

  async skrivFritekst(tekst: string): Promise<void> {
    await this.fritekst.fill(tekst);
    await this.fritekst.blur();
  }

  async kryssAvKopiTilArbeidsgiver(): Promise<void> {
    await this.kopiTilArbeidsgiver.check();
    await expect(this.kopiTilArbeidsgiver, "Orienteringsbrev til arbeidsgiver skal være valgt").toBeChecked();
  }

  async verifiserKopiTilArbeidsgiverSkjult(): Promise<void> {
    await expect(this.kopiTilArbeidsgiver, "Orienteringsbrev til arbeidsgiver skal ikke vises").toHaveCount(0);
  }

  async velgGrunnForNyttVedtak(grunn: string): Promise<void> {
    await this.grunnForNyttVedtak.selectOption({ label: grunn });
  }

  async verifiserFeilmelding(tekst: string): Promise<void> {
    await expect(
      this.avslagssteg.getByText(tekst, { exact: true }),
      `Fant ikke feilmeldingen «${tekst}»`,
    ).toBeVisible();
  }

  async verifiserBrevmottakere(mottakere: string[]): Promise<void> {
    await expect(
      this.avslagssteg.getByRole("table").locator("tbody tr td:nth-child(2)"),
      "Feil mottakere i brevlisten",
    ).toHaveText(mottakere);
  }

  async verifiserFattVedtakAktiv(aktiv: boolean): Promise<void> {
    if (aktiv) {
      await expect(this.fattVedtakKnapp, "«Fatt vedtak» skal være aktiv").toBeEnabled();
    } else {
      await expect(this.fattVedtakKnapp, "«Fatt vedtak» skal ikke være aktiv").toBeDisabled();
    }
  }

  async fattVedtak(): Promise<void> {
    await this.verifiserFattVedtakAktiv(true);
    await this.fattVedtakKnapp.click();
    await expect(
      this.page.getByRole("heading", { name: UI_TEXTS.HEADINGS.MINE_OPPGAVER }),
      "Skal havne på forsiden etter at vedtaket er fattet",
    ).toBeVisible();
  }
}
