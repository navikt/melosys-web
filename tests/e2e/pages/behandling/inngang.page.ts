import { Page } from "@playwright/test";
import { setDatoFelt } from "../../utils/testUtils";
import { BehandlingPage } from "./behandling.page";
import { PrepopulertSaksnummer } from "../../utils/testdataUtils";
import { StegvelgerPage } from "./stegvelger.page";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

/**
 * Page Object Model for Inngang-steget
 */
export class InngangPage extends StegvelgerPage {
  constructor(page: Page, saksnummer: PrepopulertSaksnummer) {
    super(page, saksnummer);
  }

  /**
   * Sett fra-dato i søknadsperiode
   */
  async setFraOgMedDato(dato: string): Promise<void> {
    return setDatoFelt("Fra og med", dato, this.page);
  }

  /**
   * Sett til-dato i søknadsperiode
   */
  async setTilOgMedDato(dato: string): Promise<void> {
    return setDatoFelt("Til og med", dato, this.page);
  }

  /**
   * Velg trygdedekning fra dropdown på Inngang-steget
   * @param label - Synlig tekst i dropdown (f.eks. "Helsedel (§ 2-9)")
   */
  async velgTrygdedekning(label: string): Promise<void> {
    await this.page.getByRole("combobox", { name: "Trygdedekning" }).selectOption({ label });
  }

  /**
   * Velg bostedsland for EØS pensjonist-saker med autocomplete
   * @param land - Land slik det vises i listen (f.eks. "Sverige (SE)")
   * @param søketekst - Starten av landet som skrives inn (f.eks. "Sver")
   */
  async velgLand(land: string, søketekst: string): Promise<void> {
    const bostedsland = new SingleSelectComponent(this.page, this.page.getByRole("combobox", { name: "Bostedsland" }));
    // Vent på at debounced API-kall fullføres
    const responsePromise = this.page.waitForResponse((resp) => resp.url().includes("/api/") && resp.status() === 200, {
      timeout: 5000,
    });
    await bostedsland.velgMedAutocomplete(land, søketekst);
    await responsePromise;
  }
}
