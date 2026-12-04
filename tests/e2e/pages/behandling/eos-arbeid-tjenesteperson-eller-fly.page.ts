import { expect, Locator, Page } from "@playwright/test";
import { EosArbeidFlereLandPage } from "./eos-arbeid-flere-land.page";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

/**
 * Page Object for vedtakssteget i EU/EØS Offentlig tjenesteperson/flyvende personell (art. 11.3 a/11.5 og 11.3 b).
 * Stegnavigasjon, begrunnelse og «Fatt vedtak» arves fra `EosArbeidFlereLandPage`.
 */
export class EosArbeidTjenestepersonEllerFlyPage extends EosArbeidFlereLandPage {
  constructor(page: Page) {
    super(page);
  }

  private get vedtakssteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get landSomSkalInformeresCombobox(): Locator {
    return this.vedtakssteg.getByRole("combobox", { name: "Hvilket land skal informeres?" });
  }

  get landSomSkalInformeres(): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.landSomSkalInformeresCombobox);
  }

  /** Spørsmålet heter «… informeres?» ved art. 11.5 og «… informeres med SED A010?» ved art. 11.3 b */
  async velgInformerUtenlandskTrygdemyndighet(valg: "Ja" | "Nei"): Promise<void> {
    const radio = this.vedtakssteg
      .getByRole("radiogroup", { name: /^Skal utenlandsk trygdemyndighet informeres/ })
      .getByRole("radio", { name: valg, exact: true });
    await radio.check();
    await expect(radio, `"${valg}" ble ikke valgt`).toBeChecked();
  }

  async sendOrienteringsbrevTilArbeidsgiver(send: boolean): Promise<void> {
    await this.vedtakssteg
      .getByRole("checkbox", { name: "Send orienteringsbrev til arbeidsgiver/virksomhet" })
      .setChecked(send);
  }

  async verifiserLåstLandSomSkalInformeres(land: string): Promise<void> {
    await expect(this.landSomSkalInformeresCombobox, "Landvelgeren skal være låst").toBeDisabled();
    await expect(
      this.vedtakssteg.getByRole("listitem").filter({ hasText: land }),
      `Fant ikke valgt land "${land}"`,
    ).toHaveText(land);
  }
}
