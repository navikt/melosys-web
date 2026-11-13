import { expect, Locator, Page } from "@playwright/test";
import { MultiSelectComponent } from "../komponenter/multiselect.component";

const LANDSPØRSMÅL = "I hvilke land skal arbeidet/næringen utføres i?";
const VURDER_DOKUMENT = 'Oppdater behandlingsstatus til "Vurder dokument"';

export type Avsender = "Bruker" | "Annen person eller virksomhet" | "Utenlandsk trygdemyndighet" | "Fritekst";

/**
 * Page Object for journalføring av en journalpost (/melosys/journalforing/<journalpostID>/<oppgaveID>)
 */
export class JournalforingPage {
  constructor(readonly page: Page) {}

  private get avsender(): Locator {
    return this.page.getByRole("radiogroup", { name: "Hvem er avsender?" });
  }

  private get landvelger(): MultiSelectComponent {
    const land = this.page.getByRole("group", { name: new RegExp(`^${LANDSPØRSMÅL}`) });
    return new MultiSelectComponent(this.page, land.getByRole("combobox", { name: LANDSPØRSMÅL, exact: true }), land);
  }

  private get vurderDokument(): Locator {
    return this.page.getByRole("checkbox", { name: VURDER_DOKUMENT });
  }

  private get journalførKnapp(): Locator {
    return this.page.getByRole("button", { name: "Journalfør", exact: true });
  }

  private sak(saksnummer: string): Locator {
    return this.page.getByRole("radio", { name: new RegExp(` ${saksnummer} `) });
  }

  async gåTil(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(
      this.page.getByRole("heading", { name: "Hvem skal dokumentet journalføres på?" }),
      "Journalføringssiden skal vises",
    ).toBeVisible();
  }

  async gåTilSed(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(
      this.page.getByRole("heading", { name: "Saksinformasjon" }),
      "SED-journalføring skal vises",
    ).toBeVisible();
  }

  async velgJournalforingGjelder(gjelder: "Bruker" | "Virksomhet"): Promise<void> {
    await this.page
      .getByRole("radiogroup")
      .filter({ has: this.page.getByRole("radio", { name: "Virksomhet", exact: true }) })
      .getByRole("radio", { name: gjelder, exact: true })
      .check();
  }

  async fyllInnOrgnr(orgnr: string): Promise<void> {
    const felt = this.page.getByRole("textbox", { name: "Org.nr.", exact: true });
    await felt.fill(orgnr);
    await felt.blur();
  }

  async verifiserNavn(navn: string): Promise<void> {
    await expect(this.page.getByText(navn, { exact: true }).first(), `Navnet ${navn} skal vises`).toBeVisible();
  }

  async velgAvsender(avsender: Avsender): Promise<void> {
    await this.avsender.getByRole("radio", { name: avsender, exact: true }).check();
  }

  async fyllInnAvsenderIdent(ident: string): Promise<void> {
    const felt = this.avsender.getByRole("textbox", { name: "F.nr./d-nr. eller org.nr." });
    await felt.fill(ident);
    await felt.blur();
  }

  async velgAvsenderLand(land: string): Promise<void> {
    const felt = this.avsender.getByRole("combobox", { name: "Land" });
    await felt.fill(land);
    await felt.press("Enter");
    await expect(this.avsender.getByText(`Trygdemyndighet i ${land}`), "Avsender skal vises").toBeVisible();
  }

  async skrivAvsenderFritekst(tekst: string): Promise<void> {
    await this.avsender.getByRole("textbox").fill(tekst);
  }

  async redigerTittel(gammel: string, ny: string, lagre = true): Promise<void> {
    await this.page
      .getByText(gammel, { exact: true })
      .locator("xpath=..")
      .getByRole("button", { name: "Rediger" })
      .click();
    const tittelendring = this.page.locator(".tittelendring");
    await tittelendring.getByRole("combobox").fill(ny);
    if (lagre) {
      await tittelendring.getByRole("button", { name: "Lagre" }).click();
      await expect(this.page.getByText(ny, { exact: true }), `Tittelen ${ny} skal vises`).toBeVisible();
    }
  }

  async slettLogiskVedlegg(tittel: string): Promise<void> {
    await this.page
      .getByText(tittel, { exact: true })
      .locator("xpath=..")
      .getByRole("button", { name: "Slett" })
      .click();
    await expect(this.page.getByText(tittel, { exact: true }), `${tittel} skal være slettet`).toHaveCount(0);
  }

  async leggTilLogiskVedlegg(tittel: string): Promise<void> {
    const leggTil = this.page.getByRole("button", { name: "Legg til", exact: true });
    await leggTil.locator("xpath=..").getByRole("combobox").fill(tittel);
    await leggTil.click();
    await expect(this.page.getByText(tittel, { exact: true }), `${tittel} skal være lagt til`).toBeVisible();
  }

  async velgOpprettNySak(): Promise<void> {
    await this.page.getByRole("radio", { name: "Opprett ny sak", exact: true }).check();
  }

  private async velg(felt: string, verdi: string): Promise<void> {
    const select = this.page.getByRole("combobox", { name: felt, exact: true });
    await expect(
      select.getByRole("option", { name: verdi, exact: true }),
      `${felt} skal ha valget ${verdi}`,
    ).toBeAttached();
    await select.selectOption({ label: verdi });
  }

  async velgSakstype(verdi: string): Promise<void> {
    await this.velg("Sakstype", verdi);
  }

  async velgSakstema(verdi: string): Promise<void> {
    await this.velg("Sakstema", verdi);
  }

  async velgBehandlingstema(verdi: string): Promise<void> {
    await this.velg("Behandlingstema", verdi);
  }

  async velgBehandlingstype(verdi: string): Promise<void> {
    await this.velg("Behandlingstype", verdi);
  }

  async verifiserBehandlingstype(verdi: string): Promise<void> {
    await expect(
      this.page.getByRole("combobox", { name: "Behandlingstype", exact: true }).locator("option:checked"),
      "Valgt behandlingstype",
    ).toHaveText(verdi);
  }

  async settPeriode(fra: string, til: string): Promise<void> {
    for (const [navn, dato] of [
      ["Fra", fra],
      ["Til", til],
    ]) {
      const felt = this.page.getByRole("textbox", { name: navn, exact: true });
      await felt.fill(dato);
      await felt.blur();
    }
  }

  async velgLand(land: string, søketekst?: string): Promise<void> {
    await this.landvelger.velg(land, søketekst);
  }

  async velgForvaltningsmelding(send: boolean): Promise<void> {
    await this.page.getByRole("radio", { name: send ? /^Ja, melding skal sendes/ : /^Nei, jeg vil sende/ }).check();
  }

  async leggIMineOppgaver(): Promise<void> {
    await this.page.getByRole("checkbox", { name: "Legg behandlingen i mine oppgaver" }).check();
  }

  async velgSak(saksnummer: string): Promise<void> {
    await this.sak(saksnummer).check();
  }

  async velgOpprettBehandling(opprett: boolean): Promise<void> {
    await this.page
      .getByRole("radio", { name: opprett ? "Opprett ny behandling" : "Uten å opprette behandling", exact: true })
      .check();
  }

  async velgBehandlingstypeForSak(behandlingstype: string): Promise<void> {
    await this.page
      .getByRole("radiogroup", { name: "Behandlingstype" })
      .getByRole("radio", { name: behandlingstype, exact: true })
      .check();
  }

  async verifiserVurderDokument(avkrysset: boolean): Promise<void> {
    await expect(this.vurderDokument, "Vurder dokument").toBeChecked({ checked: avkrysset });
  }

  async settVurderDokument(avkrysset: boolean): Promise<void> {
    await this.vurderDokument.setChecked(avkrysset);
  }

  async journalfør(): Promise<void> {
    await this.journalførKnapp.click();
    await expect(this.page, "Skal gå til forsiden etter journalføring").toHaveURL(/\/melosys\/?$/);
  }

  async journalførMedFeil(...feil: string[]): Promise<void> {
    await this.journalførKnapp.click();
    for (const melding of feil) {
      await expect(
        this.page.getByText(melding, { exact: true }).first(),
        `Feilmeldingen «${melding}» skal vises`,
      ).toBeVisible();
    }
    await expect(this.page, "Skal bli på journalføringssiden").toHaveURL(/\/journalforing\//);
  }
}
