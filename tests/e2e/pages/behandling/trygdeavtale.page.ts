import { expect, Locator, Page } from "@playwright/test";
import { SingleSelectComponent } from "../komponenter/singleselect.component";

const INNGANG = "Oppgi opplysninger fra søknaden";
const VIRKSOMHET = "Virksomhet";
const BESTEMMELSE = "Bestemmelse og vurdering";
const TRYGDEAVGIFT = "Trygdeavgift";
// Perioden har egne klassenavn i vedtakssteget (gammel flyt) og i bestemmelsessteget (forskuddsfakturering).
const PERIODE_DATOFELT = ".vurderingVedtak__datofelt, .trygdeavtalePeriode__datofelt";
const PERIODE = ".vurderingVedtak__datofelt_wrapper, .trygdeavtalePeriode__datofelt_wrapper";
const FAMILIE = "Familie";
const VEDTAK = "Omfattet av norsk trygdelovgivning - trygdeavtale";
const INGEN_FLYT_MELDING = "Du kan ikke gå videre, men:";

/**
 * Page Object for stegene i en trygdeavtale-behandling (Avtaleland)
 */
export class TrygdeavtalePage {
  constructor(readonly page: Page) {}

  private get aktivtSteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get fraOgMed(): Locator {
    return this.aktivtSteg.getByRole("textbox", { name: "Fra og med" });
  }

  private get tilOgMed(): Locator {
    return this.aktivtSteg.getByRole("textbox", { name: /^Til og med/ });
  }

  private get arbeidsland(): Locator {
    return this.aktivtSteg.getByRole("combobox", { name: /^Arbeidsland/ });
  }

  private get bestemmelse(): Locator {
    return this.aktivtSteg.getByRole("combobox", { name: "Velg bestemmelse" });
  }

  private get tilleggsbestemmelse(): Locator {
    return this.aktivtSteg.getByRole("checkbox");
  }

  private get bekreftOgFortsettKnapp(): Locator {
    return this.aktivtSteg.getByRole("button", { name: "Bekreft og fortsett", exact: true });
  }

  private get innhentRegisteropplysningerKnapp(): Locator {
    return this.aktivtSteg.getByRole("button", { name: "Innhent registeropplysninger", exact: true });
  }

  private get fattVedtakKnapp(): Locator {
    return this.aktivtSteg.getByRole("button", { name: "Fatt vedtak", exact: true });
  }

  private get kopiTilArbeidsgiver(): Locator {
    return this.aktivtSteg.getByRole("checkbox", { name: "Send kopi til arbeidsgiver/virksomhet" });
  }

  // Editorene har ikke label-kobling, så vi finner første editor etter feltets label.
  private editor(label: string): Locator {
    return this.aktivtSteg
      .getByText(label, { exact: true })
      .locator("xpath=following::div[contains(@class,'ql-editor')][1]");
  }

  private familiemedlem(navn: string): Locator {
    return this.aktivtSteg.getByRole("radiogroup", { name: new RegExp(`^${navn} `) });
  }

  // Begrunnelsen står rett etter familiemedlemmets Ja/Nei, og vises bare ved «Nei»
  private begrunnelse(navn: string): Locator {
    return this.familiemedlem(navn).locator("xpath=following::select[1]");
  }

  private async verifiserSteg(tittel: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("heading", { name: tittel, exact: true })).toBeVisible();
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await this.verifiserSteg(INNGANG);
  }

  async verifiserStegliste(steg: string[]): Promise<void> {
    await expect(this.page.locator("ul.stegLinje .stegIkon"), "Feil steg i steglisten").toHaveText(steg);
  }

  // === Inngang ===

  async fyllPeriode(fom: string, tom: string): Promise<void> {
    await this.fraOgMed.fill(fom);
    await this.fraOgMed.press("Tab");
    await this.tilOgMed.fill(tom);
    await this.tilOgMed.press("Tab");
  }

  async velgArbeidsland(land: string, søketekst: string = land): Promise<void> {
    await new SingleSelectComponent(this.page, this.arbeidsland).velgMedAutocomplete(land, søketekst);
  }

  async verifiserInngang({ fom, tom, land }: { fom: string; tom: string; land: string }): Promise<void> {
    await expect(this.fraOgMed).toHaveValue(fom);
    await expect(this.tilOgMed).toHaveValue(tom);
    await new SingleSelectComponent(this.page, this.arbeidsland).verifiserValgt(land);
  }

  /**
   * Verifiser at landet ikke har støtte i flyten: melding og «Innhent registeropplysninger» i stedet for «Bekreft og fortsett»
   */
  async verifiserLandUtenStøtte(): Promise<void> {
    await expect(this.aktivtSteg.getByText(INGEN_FLYT_MELDING)).toBeVisible();
    await expect(this.innhentRegisteropplysningerKnapp).toBeEnabled();
    await expect(this.bekreftOgFortsettKnapp).toHaveCount(0);
  }

  async bekreftInngang(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
    await this.verifiserSteg(VIRKSOMHET);
  }

  // Avtaleland starter oppfriskingen uten å spørre først.
  async bekreftInngangMedOppfrisking(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
  }

  // === Virksomhet ===

  async velgVirksomhet(navn: string): Promise<void> {
    await this.aktivtSteg.getByRole("radio", { name: navn }).check();
  }

  async verifiserValgtVirksomhet(navn: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("radio", { name: navn })).toBeChecked();
  }

  async verifiserVirksomhetIkkeValgt(navn: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("radio", { name: navn })).not.toBeChecked();
  }

  async bekreftVirksomhet(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
    await this.verifiserSteg(BESTEMMELSE);
  }

  // === Bestemmelse ===

  async velgVedtak(vedtak: string): Promise<void> {
    await this.aktivtSteg.getByRole("radio", { name: vedtak }).check();
  }

  async velgBestemmelse(bestemmelse: string): Promise<void> {
    await this.bestemmelse.selectOption({ label: bestemmelse });
  }

  async velgTilleggsbestemmelse(): Promise<void> {
    await this.tilleggsbestemmelse.check();
  }

  async verifiserBestemmelse({
    vedtak,
    bestemmelse,
    tilleggsbestemmelse,
  }: {
    vedtak: string;
    bestemmelse?: string;
    tilleggsbestemmelse?: boolean;
  }): Promise<void> {
    await expect(this.aktivtSteg.getByRole("radio", { name: vedtak })).toBeChecked();
    if (bestemmelse === undefined) {
      await expect(this.bestemmelse).toHaveCount(0);
    } else {
      await expect(this.bestemmelse.locator("option:checked")).toHaveText(bestemmelse);
    }
    if (tilleggsbestemmelse === undefined) {
      await expect(this.tilleggsbestemmelse).toHaveCount(0);
    } else if (tilleggsbestemmelse) {
      await expect(this.tilleggsbestemmelse).toBeChecked();
    } else {
      await expect(this.tilleggsbestemmelse).not.toBeChecked();
    }
  }

  async bekreftBestemmelse(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
    await this.verifiserSteg(FAMILIE);
  }

  /** Med forskuddsfakturering kommer Trygdeavgift etter Bestemmelse */
  async bekreftBestemmelseTilTrygdeavgift(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
    await this.verifiserSteg(TRYGDEAVGIFT);
  }

  async gåTilFamilie(): Promise<void> {
    await this.bekreftInngang();
    await this.bekreftVirksomhet();
    await this.bekreftBestemmelse();
  }

  // === Trygdeavgift ===

  async velgSkattepliktig(erSkattepliktig: boolean): Promise<void> {
    const radio = this.aktivtSteg
      .getByRole("radiogroup", { name: "Skattepliktig" })
      .getByRole("radio", { name: erSkattepliktig ? "Ja" : "Nei" });
    await radio.check();
    await expect(radio, "Skattepliktig ble ikke valgt").toBeChecked();
  }

  async leggInnArbeidsinntektOgVentPåBeregning(bruttoinntekt: string): Promise<void> {
    await this.aktivtSteg.getByRole("combobox", { name: "Inntektskilde" }).selectOption({ label: "Arbeidsinntekt" });
    const felt = this.aktivtSteg.getByRole("textbox", { name: "Bruttoinntekt" });
    await felt.fill(bruttoinntekt);
    await felt.press("Tab");
    await expect(
      this.aktivtSteg.getByRole("heading", { name: "Foreløpig beregnet trygdeavgift" }),
      "Trygdeavgiften ble ikke beregnet",
    ).toBeVisible();
  }

  async verifiserBeregnetAvgift(rad: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("row", { name: rad }), "Fant ikke beregnet trygdeavgift").toBeVisible();
  }

  async bekreftTrygdeavgift(): Promise<void> {
    await expect(this.bekreftOgFortsettKnapp, "«Bekreft og fortsett» er ikke aktiv").toBeEnabled();
    await this.bekreftOgFortsettKnapp.click();
    await this.verifiserSteg(FAMILIE);
  }

  // === Familie ===

  async velgOmfattet(navn: string, omfattet: boolean): Promise<void> {
    await this.familiemedlem(navn)
      .getByRole("radio", { name: omfattet ? "Ja" : "Nei" })
      .check();
  }

  async velgBegrunnelse(navn: string, begrunnelse: string): Promise<void> {
    await this.begrunnelse(navn).selectOption({ label: begrunnelse });
  }

  async skrivFritekst(label: string, tekst: string): Promise<void> {
    await this.editor(label).fill(tekst);
  }

  async verifiserFamiliemedlem(
    navn: string,
    { omfattet, begrunnelse }: { omfattet: boolean | null; begrunnelse?: string },
  ): Promise<void> {
    const ja = this.familiemedlem(navn).getByRole("radio", { name: "Ja" });
    const nei = this.familiemedlem(navn).getByRole("radio", { name: "Nei" });
    await expect(ja).toBeChecked({ checked: omfattet === true });
    await expect(nei).toBeChecked({ checked: omfattet === false });
    if (begrunnelse !== undefined) {
      await expect(this.begrunnelse(navn).locator("option:checked")).toHaveText(begrunnelse);
    }
  }

  async verifiserFritekst(label: string, tekst: string): Promise<void> {
    await expect(this.editor(label)).toHaveText(tekst);
  }

  async verifiserFritekstSkjult(label: string): Promise<void> {
    await expect(this.aktivtSteg.getByText(label, { exact: true })).toHaveCount(0);
  }

  async verifiserIngenFamilie(): Promise<void> {
    await expect(this.aktivtSteg.getByText("Ingen medfølgende familiemedlemmer.")).toBeVisible();
  }

  async bekreftFamilie(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
    await this.verifiserSteg(VEDTAK);
  }

  // === Periode (i Vedtak, eller i Bestemmelse når forskuddsfakturering er på) ===

  async endreTilDato(dato: string): Promise<void> {
    await this.aktivtSteg.getByRole("button", { name: "Endre", exact: true }).click();
    const felt = this.aktivtSteg.locator(PERIODE_DATOFELT).getByRole("textbox");
    await felt.fill(dato);
    await felt.press("Tab");
    await this.aktivtSteg.getByRole("button", { name: "Lagre", exact: true }).click();
  }

  async verifiserPeriode(fom: string, tom: string): Promise<void> {
    await expect(this.aktivtSteg.locator(PERIODE)).toContainText(`${fom} - ${tom}`);
  }

  async verifiserIngenPeriode(): Promise<void> {
    await expect(this.aktivtSteg.locator(PERIODE)).toHaveCount(0);
  }

  // === Vedtak ===

  async velgKopiTilArbeidsgiver(kopi: boolean): Promise<void> {
    await this.kopiTilArbeidsgiver.setChecked(kopi);
  }

  async verifiserKopiTilArbeidsgiver(kopi: boolean | null): Promise<void> {
    if (kopi === null) {
      await expect(this.kopiTilArbeidsgiver).toHaveCount(0);
    } else {
      await expect(this.kopiTilArbeidsgiver).toBeChecked({ checked: kopi });
    }
  }

  async verifiserKanFatteVedtak(): Promise<void> {
    await expect(this.fattVedtakKnapp).toBeEnabled();
  }

  async verifiserKanIkkeFatteVedtak(): Promise<void> {
    await expect(this.fattVedtakKnapp).toBeDisabled();
  }

  async fattVedtak(): Promise<void> {
    await this.fattVedtakKnapp.click();
    await expect(this.page).toHaveURL(/\/melosys\/?$/);
  }

  async verifiserIngenFlytMelding(synlig: boolean): Promise<void> {
    await expect(this.aktivtSteg.getByText(INGEN_FLYT_MELDING)).toHaveCount(synlig ? 1 : 0);
  }

  async verifiserKanFortsette(): Promise<void> {
    await expect(this.bekreftOgFortsettKnapp).toBeEnabled();
  }

  async verifiserKanIkkeFortsette(): Promise<void> {
    await expect(this.bekreftOgFortsettKnapp).toBeDisabled();
  }
}
