import { expect, Locator, Page } from "@playwright/test";
import { UI_TEXTS } from "../../config/ui-texts";
import { EosArbeidFlereLandPage } from "./eos-arbeid-flere-land.page";

/**
 * Page Object for «Anmodning om unntak» og «Svar på anmodning» i EU/EØS Utsendt arbeidstaker / skip / direkte til
 * artikkel 16. Stegnavigasjon, mottakerinstitusjon og dokumentlisten arves fra `EosArbeidFlereLandPage`.
 */
export class EosAnmodningUnntakPage extends EosArbeidFlereLandPage {
  constructor(page: Page) {
    super(page);
  }

  private get steg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get sendBreveneKnapp(): Locator {
    return this.steg.getByRole("button", { name: "Send brevene" });
  }

  private get bekreftKnapp(): Locator {
    return this.steg.getByRole("button", { name: UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT });
  }

  private tidligereMedlemsperiode(periode: string): Locator {
    return this.steg.getByRole("checkbox", { name: `Periode: ${periode}` });
  }

  async velgTidligereMedlemsperiode(periode: string): Promise<void> {
    await this.tidligereMedlemsperiode(periode).check();
    await this.verifiserTidligereMedlemsperiode(periode, true);
  }

  async verifiserTidligereMedlemsperiode(periode: string, valgt: boolean): Promise<void> {
    const avkrysning = this.tidligereMedlemsperiode(periode);
    if (valgt) {
      await expect(avkrysning, `Perioden ${periode} skal være valgt`).toBeChecked();
    } else {
      await expect(avkrysning, `Perioden ${periode} skal ikke være valgt`).not.toBeChecked();
    }
  }

  /** Velger artikkelen det søkes unntak fra, med visningsteksten (f.eks. «Rfo. 883/2004 art.13(1)(a)») */
  async velgUnntakFra(artikkel: string): Promise<void> {
    await this.steg
      .getByRole("combobox", { name: "Artikkelen det søkes unntak fra" })
      .selectOption({ label: artikkel });
  }

  async velgBegrunnelse(begrunnelse: string): Promise<void> {
    await this.steg.getByRole("combobox", { name: "Legg til begrunnelse" }).selectOption({ label: begrunnelse });
  }

  async verifiserFeilmelding(tekst: string): Promise<void> {
    await expect(this.steg.getByText(tekst), `Fant ikke feilmeldingen "${tekst}"`).toBeVisible();
  }

  async sendBrevene(): Promise<void> {
    await expect(this.sendBreveneKnapp, `"Send brevene" er ikke aktiv`).toBeEnabled();
    await this.sendBreveneKnapp.click();
  }

  async velgSvar(svar: "Innvilgelse" | "Delvis innvilgelse" | "Avslag"): Promise<void> {
    await this.steg.getByRole("radio", { name: svar, exact: true }).check();
  }

  async verifiserValgtSvar(svar: "Innvilgelse" | "Delvis innvilgelse" | "Avslag"): Promise<void> {
    await expect(this.steg.getByRole("radio", { name: svar, exact: true }), `"${svar}" skal være valgt`).toBeChecked();
  }

  /** Fyller perioden ved delvis innvilgelse (dd.mm.åååå) */
  async fyllEndretPeriode(fom: string, tom: string): Promise<void> {
    for (const [felt, dato] of [
      ["Startdato", fom],
      ["Sluttdato", tom],
    ]) {
      const tekstfelt = this.steg.getByRole("textbox", { name: felt });
      await tekstfelt.fill(dato);
      await tekstfelt.press("Tab");
    }
  }

  private get svarBegrunnelse(): Locator {
    return this.steg.getByRole("textbox", { name: "Begrunnelse" });
  }

  async skrivSvarBegrunnelse(tekst: string): Promise<void> {
    await this.svarBegrunnelse.fill(tekst);
  }

  async verifiserSvarBegrunnelse(tekst: string): Promise<void> {
    await expect(this.svarBegrunnelse, "Feil begrunnelse i svaret").toHaveValue(tekst);
  }

  async verifiserBekreftAktiv(aktiv: boolean): Promise<void> {
    const melding = `"${UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT}" skal${aktiv ? "" : " ikke"} være aktiv`;
    if (aktiv) {
      await expect(this.bekreftKnapp, melding).toBeEnabled();
    } else {
      await expect(this.bekreftKnapp, melding).toBeDisabled();
    }
  }
}
