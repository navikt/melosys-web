import { expect, Locator, Page } from "@playwright/test";
import { MultiSelectComponent } from "../komponenter/multiselect.component";

const PERIODE_OG_LAND = "Periode og land";
const FLERE_LAND_UKJENT_HVILKE = "Flere land. Ikke kjent hvilke.";

/**
 * Page Object for menypunktet «Periode og land» på en EU/EØS-behandling.
 */
export class SoknadslandPage {
  constructor(readonly page: Page) {}

  private get panel(): Locator {
    return this.page.locator(`[id="${PERIODE_OG_LAND}"]`);
  }

  private get land(): Locator {
    return this.panel.locator(".soknadslandvelger");
  }

  private get periode(): Locator {
    return this.panel.locator(".soknadsperiode");
  }

  private get lagrePeriodeKnapp(): Locator {
    return this.periode.getByRole("button", { name: "Lagre", exact: true });
  }

  private get landvelger(): Locator {
    return this.land.getByRole("combobox", { name: "Velg land", exact: true });
  }

  private get flereLandUkjentHvilke(): Locator {
    return this.land.getByRole("checkbox", { name: FLERE_LAND_UKJENT_HVILKE });
  }

  private get valgteLand(): MultiSelectComponent {
    return new MultiSelectComponent(this.page, this.landvelger, this.land);
  }

  async goto(url: string): Promise<void> {
    await this.installerKlokke();
    await this.page.goto(url);
    await this.åpnePanel();
  }

  async installerKlokke(): Promise<void> {
    await this.page.clock.install();
  }

  async åpnePanel(): Promise<void> {
    await this.page.getByRole("button", { name: PERIODE_OG_LAND, exact: true }).click();
    await expect(this.land).toBeVisible();
  }

  async stoppKlokken(): Promise<void> {
    await this.page.clock.pauseAt(new Date(Date.now() + 60_000));
  }

  async spolFrem(millisekunder: number): Promise<void> {
    await this.page.clock.runFor(millisekunder);
  }

  async verifiserPeriode(tekst: string): Promise<void> {
    await expect(this.periode.getByText(tekst, { exact: true }), "Søknadsperioden vises").toBeVisible();
  }

  async redigerPeriode(): Promise<void> {
    await this.periode.getByRole("button", { name: "Rediger", exact: true }).click();
  }

  private get sluttdato(): Locator {
    return this.periode.getByRole("textbox", { name: "Til og med", exact: true });
  }

  async verifiserSluttdato(dato: string): Promise<void> {
    await expect(this.sluttdato, "Sluttdato ved ny redigering").toHaveValue(dato);
  }

  async endreSluttdato(dato: string): Promise<void> {
    await this.sluttdato.fill(dato);
    await this.sluttdato.press("Tab");
  }

  async verifiserUgyldigPeriode(feil: string): Promise<void> {
    await expect(this.periode.getByText(feil, { exact: true }), "Mangler feil for søknadsperioden").toBeVisible();
    await expect(this.lagrePeriodeKnapp, "Ugyldig periode skal ikke kunne lagres").toBeDisabled();
  }

  async lagrePeriode(): Promise<void> {
    await this.lagrePeriodeKnapp.click();
  }

  async avbrytPeriode(): Promise<void> {
    await this.periode.getByRole("button", { name: "Avbryt", exact: true }).click();
  }

  async verifiserSkrivebeskyttet(): Promise<void> {
    const rediger = this.panel.getByRole("button", { name: "Rediger", exact: true });
    await expect(rediger, "Panelet skal ikke kunne redigeres").toHaveCount(0);
  }

  async verifiserLagredeLand(tekst: string): Promise<void> {
    await expect(this.landvelger).toHaveCount(0);
    await expect(this.land.getByText(tekst, { exact: true })).toBeVisible();
  }

  async rediger(): Promise<void> {
    await this.land.getByRole("button", { name: "Rediger", exact: true }).click();
    await expect(this.landvelger).toBeVisible();
  }

  /**
   * Søk etter landet og velg det
   */
  async velg(land: string, søketekst: string = land): Promise<void> {
    await this.valgteLand.velg(land, søketekst);
  }

  async fjern(land: string): Promise<void> {
    await this.valgteLand.fjern(land);
  }

  async verifiserPanelfeil(panel: string, feil: string): Promise<void> {
    const varsel = this.page.locator(".mottatteopplysninger_feilmeldinger");
    await expect(varsel, "Mangler varsel om ugyldige felt i menypanelet").toBeVisible();
    await expect(varsel.getByRole("listitem"), "Feil menypunkt eller valideringsmelding").toHaveText([panel, feil]);
  }

  async fjernSisteMedBackspace(): Promise<void> {
    await this.valgteLand.fjernSisteMedBackspace();
  }

  /**
   * Verifiser at nøyaktig de oppgitte landene er valgt, i valgt rekkefølge
   */
  async verifiserValgte(forventet: string[]): Promise<void> {
    await this.valgteLand.verifiserValgte(forventet);
  }

  async klikkFlereLandUkjentHvilke(): Promise<void> {
    await this.flereLandUkjentHvilke.click();
  }

  async verifiserFlereLandUkjentHvilke(valgt: boolean): Promise<void> {
    await (valgt
      ? expect(this.flereLandUkjentHvilke).toBeChecked()
      : expect(this.flereLandUkjentHvilke).not.toBeChecked());
  }

  async verifiserLandvelgerAktiv(aktiv: boolean): Promise<void> {
    await (aktiv ? expect(this.landvelger).toBeEnabled() : expect(this.landvelger).toBeDisabled());
  }

  async lagre(): Promise<void> {
    await this.land.getByRole("button", { name: "Lagre", exact: true }).click();
  }

  async avbryt(): Promise<void> {
    await this.land.getByRole("button", { name: "Avbryt", exact: true }).click();
  }
}
