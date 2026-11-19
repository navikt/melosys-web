import { expect, Locator, Page } from "@playwright/test";
import { BehandlingPage } from "./behandling.page";
import { PrepopulertSaksnummer } from "../../utils/testdataUtils";
import { SingleSelectComponent } from "../komponenter/singleselect.component";
import { finnCheckboxGroup, finnCombobox, finnKnapp, setDatoFelt, velgRadioknapp } from "../../utils/testUtils";
import { UI_TEXTS } from "../../config/ui-texts";

/**
 * Page Object for stegvelger-navigasjon
 * Håndterer navigasjon mellom steg og verifisering av steg-status
 */
export class StegvelgerPage extends BehandlingPage {
  constructor(page: Page, saksnummer: PrepopulertSaksnummer) {
    super(page, saksnummer);
  }

  /**
   * Hent steg-tittel (h1) i aktivt steg
   */
  private get stegTittel(): Locator {
    return this.page.locator("h1.stegvelgertittel").first();
  }

  /**
   * Hent progressbar-elementene
   * Støtter både hovedstegvelger (.stegvelger__steg) og enkelStegvelger (.stegIkon)
   */
  private get progressbarSteg(): Locator {
    return this.page.locator(".stegvelger__steg, .stegIkon");
  }

  /**
   * Hent "Bekreft og fortsett"-knappen i aktivt steg
   */
  private async hentBekreftOgFortsettKnapp(): Promise<Locator> {
    return finnKnapp(UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT, this.page);
  }

  /**
   * Hent "Tilbake"-knappen i aktivt steg
   */
  private async hentTilbakeKnapp(): Promise<Locator> {
    return finnKnapp(UI_TEXTS.BUTTONS.TILBAKE, this.page);
  }

  /**
   * Verifiser at "Bekreft og fortsett"-knappen er deaktivert
   */
  async verifiserBekreftOgFortsettKnappDeaktivert(): Promise<void> {
    const knapp = await this.hentBekreftOgFortsettKnapp();
    await expect(knapp, `${this.ctx}: "${UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT}" er uventet aktivert`).toBeDisabled();
  }

  /**
   * Verifiser at "Bekreft og fortsett"-knappen er aktivert
   */
  async verifiserBekreftKnappAktivert(): Promise<void> {
    const knapp = await this.hentBekreftOgFortsettKnapp();
    await expect(knapp, `${this.ctx}: "${UI_TEXTS.BUTTONS.BEKREFT_OG_FORTSETT}" er uventet deaktivert`).toBeEnabled();
  }

  /**
   * Klikk "Bekreft og fortsett" og vent på neste steg
   */
  async klikkBekreftOgFortsett(): Promise<void> {
    await this.verifiserBekreftKnappAktivert();
    const nåværendeTittel = await this.stegTittel.textContent();
    const knapp = await this.hentBekreftOgFortsettKnapp();
    await knapp.click();

    // Vent på at tittelen endres (vi er på nytt steg)
    await expect(this.stegTittel, `${this.ctx}: Steget endret seg ikke etter klikk`).not.toHaveText(nåværendeTittel!);
  }

  /**
   * Klikk "Tilbake" og vent på forrige steg
   */
  async gåTilbake(): Promise<void> {
    const nåværendeTittel = await this.stegTittel.textContent();
    const knapp = await this.hentTilbakeKnapp();
    await knapp.click();

    // Vent på at tittelen endres
    await expect(this.stegTittel, `${this.ctx}: Steget endret seg ikke etter tilbake`).not.toHaveText(nåværendeTittel!);
  }

  /**
   * Hent nåværende steg-tittel
   */
  async hentStegTittel(): Promise<string> {
    return (await this.stegTittel.textContent()) || "";
  }

  /**
   * Verifiser at vi er på forventet steg
   */
  async verifiserSteg(forventetTittel: string | RegExp): Promise<void> {
    await expect(this.stegTittel, `${this.ctx}: Feil steg-tittel`).toHaveText(forventetTittel);
  }

  /**
   * Klikk på et spesifikt steg i progressbar
   */
  async klikkPåSteg(stegNummer: number): Promise<void> {
    const steg = this.progressbarSteg.nth(stegNummer - 1);
    await expect(steg, `${this.ctx}: Fant ikke steg ${stegNummer} i progressbar`).toBeVisible();
    await steg.click();
  }

  // === FTRL-spesifikke hjelpemetoder ===

  /**
   * Fyll ut minimum for Inngang-steget (FTRL YRKESAKTIV)
   *
   * FTRL Inngang krever:
   * - Fra og med dato
   * - Arbeidsland (RadioGroup: "Velg land fra liste" + MultiSelect)
   * - Trygdedekning (Select)
   */
  async fyllUtInngangMinimum(fomDato: string, arbeidsland: string = "Sverige", tomDato?: string): Promise<void> {
    // Fyll ut fra og med dato
    await setDatoFelt("Fra og med", fomDato, this.page);
    await this.page.keyboard.press("Tab"); // Lukk evt. datepicker

    // Fyll ut til og med dato hvis oppgitt
    if (tomDato) {
      await setDatoFelt("Til og med", tomDato, this.page);
      await this.page.keyboard.press("Tab");
    }

    // Velg "Velg land fra liste" radio
    await velgRadioknapp("Velg land fra liste", this.page);

    // Vent på at MultiSelect-komponenten vises etter radioknapp-klikk
    const landMultiSelect = this.page.locator(".land_multiselect");
    await expect(landMultiSelect, `${this.ctx}: Land MultiSelect dukket ikke opp etter radioknapp-klikk`).toBeVisible();

    // Åpne dropdown og velg land
    const landInput = landMultiSelect.locator("input");
    await landInput.click();

    const landOption = this.page.getByRole("option", { name: arbeidsland, exact: true });
    await expect(landOption, `${this.ctx}: Land-option "${arbeidsland}" ikke funnet i dropdown`).toBeVisible();
    await landOption.click();
    await landInput.press("Escape");

    // Velg trygdedekning fra dropdown
    const trygdedekningSelect = await finnCombobox("Trygdedekning", this.page, 5000);
    await trygdedekningSelect.selectOption({ index: 1 });

    // Vent på at validering kjører
    await this.page.waitForTimeout(500);
  }

  /**
   * Velg første virksomhet i Virksomhet-steget (FTRL)
   */
  async velgFørsteVirksomhet(): Promise<void> {
    const virksomhetGruppe = await finnCheckboxGroup("Velg virksomhet(er)", this.page);
    const virksomhetCheckbox = virksomhetGruppe.getByRole("checkbox").first();
    await expect(virksomhetCheckbox, `${this.ctx}: Fant ingen virksomhet-checkbox`).toBeVisible();
    await virksomhetCheckbox.check();

    // Wait for form validation to update
    await this.page.waitForTimeout(300);
  }

  /**
   * Velg bestemmelse i Bestemmelse-steget (FTRL)
   * @param bestemmelse Søkestreng for bestemmelse (kan være delvis match, f.eks. "§ 2-5")
   */
  async velgBestemmelse(bestemmelse: string): Promise<void> {
    const bestemmelseSelect = await finnCombobox("Hvilken bestemmelse skal søknaden vurderes etter?", this.page, 5000);

    // Vent på at bestemmelser lastes fra API (flere options enn bare "Velg...")
    await this.page.waitForFunction(
      (selector) => {
        const select = document.querySelector(selector) as HTMLSelectElement;
        return select && select.options.length > 1;
      },
      'select[name="bestemmelser"]',
      { timeout: 10000 },
    );

    // Hent alle options og finn første som inneholder søkestrengen
    const options = bestemmelseSelect.locator("option");
    const count = await options.count();

    let valgt = false;
    let førsteGyldigeIndex = -1;
    let valgtValue = "";

    for (let i = 0; i < count; i++) {
      const optionText = await options.nth(i).textContent();
      const optionValue = await options.nth(i).getAttribute("value");
      // Hopp over "Velg..." placeholder
      if (optionText && !optionText.toLowerCase().includes("velg") && optionValue) {
        if (førsteGyldigeIndex === -1) {
          førsteGyldigeIndex = i;
          valgtValue = optionValue;
        }

        if (optionText.includes(bestemmelse)) {
          valgtValue = optionValue;
          valgt = true;
          break;
        }
      }
    }

    // Velg bestemmelse via value (mer pålitelig enn index)
    if (valgtValue) {
      await bestemmelseSelect.selectOption(valgtValue);
    } else if (førsteGyldigeIndex >= 0) {
      await bestemmelseSelect.selectOption({ index: førsteGyldigeIndex });
    }

    // Verifiser at en bestemmelse faktisk ble valgt (ikke "Velg...")
    const selectedValue = await bestemmelseSelect.inputValue();
    expect(
      selectedValue,
      `${this.ctx}: Kunne ikke velge bestemmelse - ingen option ble valgt (fant ${count} options)`,
    ).toBeTruthy();

    // Vent på at React prosesserer change
    await this.page.waitForTimeout(500);

    // Noen bestemmelser viser tilleggsspørsmål som må besvares.
    // Svarer "Ja" på alle radiogrupper som dukker opp (dynamisk)
    // Maks 3 iterasjoner for å håndtere dynamisk visning
    for (let i = 0; i < 3; i++) {
      // Finn alle synlige radiogrupper
      const radioGroups = this.page.locator("fieldset, [role='group']").filter({
        has: this.page.getByRole("radio"),
      });

      const groupCount = await radioGroups.count();
      let foundUnchecked = false;

      for (let g = 0; g < groupCount; g++) {
        const group = radioGroups.nth(g);
        const jaRadio = group.getByRole("radio", { name: "Ja" });

        if (await jaRadio.isVisible({ timeout: 500 }).catch(() => false)) {
          const isChecked = await jaRadio.isChecked();
          if (!isChecked) {
            await jaRadio.check();
            foundUnchecked = true;
            await this.page.waitForTimeout(300);
            break; // Ny radiogruppe kan ha blitt vist, start på nytt
          }
        }
      }

      if (!foundUnchecked) break;
    }

    await this.page.waitForTimeout(300);
  }

  /**
   * Fyll ut minimum for Perioder-steget (FTRL)
   * Fyller ut "Til og med" dato, trygdedekning og resultat for første periode
   */
  async fyllUtPerioderMinimum(): Promise<void> {
    // Fyll ut "Til og med" dato (påkrevd felt)
    await setDatoFelt("Til og med", "31.12.2024", this.page);
    await this.page.waitForTimeout(300);

    // Velg trygdedekning for første periode
    const trygdedekningSelect = this.page.getByRole("combobox", { name: "Trygdedekning" }).first();
    if (await trygdedekningSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Vent på at trygdedekning-options lastes (basert på valgt bestemmelse fra forrige steg)
      await this.page.waitForFunction(
        (selector) => {
          const select = document.querySelector(selector) as HTMLSelectElement;
          return select && select.options.length > 1; // Mer enn bare "Velg..."
        },
        'select[name*="trygdedekning"]',
        { timeout: 10000 },
      );

      const selectedIndex = await trygdedekningSelect.evaluate((el: HTMLSelectElement) => el.selectedIndex);
      if (selectedIndex <= 0) {
        await trygdedekningSelect.selectOption({ index: 1 });
      }
    }

    // Velg resultat for første periode
    const resultatSelect = this.page.getByRole("combobox", { name: UI_TEXTS.LABELS.RESULTAT }).first();
    if (await resultatSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      const selectedIndex = await resultatSelect.evaluate((el: HTMLSelectElement) => el.selectedIndex);
      if (selectedIndex <= 0) {
        await resultatSelect.selectOption({ index: 1 });
      }
    }

    await this.page.waitForTimeout(500);
  }

  /**
   * Fyll ut Perioder-steget med spesifikt år (for å unngå "tidligere år"-advarsel på Trygdeavgift)
   */
  async fyllUtPerioderMedÅr(år: string): Promise<void> {
    await setDatoFelt("Til og med", `31.12.${år}`, this.page);
    await this.page.waitForTimeout(300);

    const trygdedekningSelect = this.page.getByRole("combobox", { name: "Trygdedekning" }).first();
    if (await trygdedekningSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await this.page.waitForFunction(
        (selector) => {
          const select = document.querySelector(selector) as HTMLSelectElement;
          return select && select.options.length > 1;
        },
        'select[name*="trygdedekning"]',
        { timeout: 10000 },
      );

      const selectedIndex = await trygdedekningSelect.evaluate((el: HTMLSelectElement) => el.selectedIndex);
      if (selectedIndex <= 0) {
        await trygdedekningSelect.selectOption({ index: 1 });
      }
    }

    const resultatSelect = this.page.getByRole("combobox", { name: UI_TEXTS.LABELS.RESULTAT }).first();
    if (await resultatSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      const selectedIndex = await resultatSelect.evaluate((el: HTMLSelectElement) => el.selectedIndex);
      if (selectedIndex <= 0) {
        await resultatSelect.selectOption({ index: 1 });
      }
    }

    await this.page.waitForTimeout(500);
  }

  // === EU/EØS IKKE_YRKESAKTIV-spesifikke hjelpemetoder ===

  /**
   * Fyll ut minimum for EU/EØS IKKE_YRKESAKTIV Inngang-steget.
   *
   * For IKKE_YRKESAKTIV vises et skjema med:
   * - Fra og med (fom) - påkrevd
   * - Til og med (tom) - valgfri
   * - Land - påkrevd
   *
   * @param fomDato Fra og med dato (norsk format: DD.MM.YYYY)
   * @param land Landkode eller landnavn å velge
   */
  async fyllUtEosIkkeYrkesaktivInngang(
    fomDato: string = "01.01.2024",
    land: string = "Sverige",
    søketekst: string = land,
  ): Promise<void> {
    // Sjekk om knappen allerede er aktiv (data forhåndsutfylt)
    const knapp = await this.hentBekreftOgFortsettKnapp();
    const erAktiv = await knapp.isEnabled().catch(() => false);
    if (erAktiv) return;

    // Fyll ut "Fra og med" dato
    await setDatoFelt("Fra og med", fomDato, this.page);

    await new SingleSelectComponent(
      this.page,
      this.page.locator(".stegFane--aktiv").getByRole("combobox", { name: "Land", exact: true }),
    ).velgMedAutocomplete(land, søketekst);

    await this.page.waitForTimeout(500);
  }
}
