import { expect, Locator, Page } from "@playwright/test";
import type { MottatteOpplysningerRequest } from "../../mocks/eosVurderUtpekingMock";
import { SingleSelectComponent } from "../komponenter/singleselect.component";
import { setDatoFelt } from "../../utils/testUtils";

const OVERGANGSREGLER_LEGEND = "Overgangsregler gjelder";

/**
 * Page Object for «Vurder lovvalgsbeslutningen (A003)» (EU/EØS, vurdering av utpeking)
 */
export class EosVurderUtpekingPage {
  constructor(readonly page: Page) {}

  private get aktivtSteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get overgangsregler(): Locator {
    return this.aktivtSteg.getByRole("group", { name: OVERGANGSREGLER_LEGEND, exact: true });
  }

  get grunnlag(): SingleSelectComponent {
    return new SingleSelectComponent(this.page, this.aktivtSteg.getByRole("combobox", { name: "Grunnlag" }));
  }

  get nyttLovvalgsland(): SingleSelectComponent {
    return new SingleSelectComponent(
      this.page,
      this.aktivtSteg.getByRole("combobox", { name: "Foreslå nytt lovvalgsland (valgfri)" }),
    );
  }

  private get bekreftOgFortsettKnapp(): Locator {
    return this.aktivtSteg.getByRole("button", { name: "Bekreft og fortsett", exact: true });
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await expect(this.aktivtSteg.getByText("Vurder lovvalgsbeslutningen (A003)")).toBeVisible();
  }

  async velgVurdering(label: string): Promise<void> {
    await this.aktivtSteg.getByRole("radio", { name: label, exact: true }).check();
  }

  async verifiserValgtVurdering(label: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("radio", { name: label, exact: true })).toBeChecked();
  }

  async verifiserBucLukket(): Promise<void> {
    await expect(this.aktivtSteg.getByText("BUC er lukket", { exact: true })).toBeVisible();
  }

  async verifiserLovvalgsland(land: string): Promise<void> {
    await expect(this.aktivtSteg.getByText("Lovvalgsland", { exact: true })).toBeVisible();
    await expect(this.aktivtSteg.getByText(land, { exact: true })).toBeVisible();
  }

  async settLovvalgsperiode({ fom, tom }: { fom?: string; tom?: string }): Promise<void> {
    if (fom !== undefined) await setDatoFelt("Fra og med", fom, this.aktivtSteg);
    if (tom !== undefined) await setDatoFelt("Til og med", tom, this.aktivtSteg);
    await this.page.keyboard.press("Tab");
  }

  async verifiserLovvalgsperiode(fom: string, tom: string): Promise<void> {
    await expect(this.aktivtSteg.getByRole("textbox", { name: "Fra og med" })).toHaveValue(fom);
    await expect(this.aktivtSteg.getByRole("textbox", { name: "Til og med" })).toHaveValue(tom);
  }

  async verifiserPeriodeFeilmelding(tekst: string, synlig: boolean): Promise<void> {
    await expect(this.aktivtSteg.getByText(tekst, { exact: true })).toHaveCount(synlig ? 1 : 0);
  }

  async kryssAvOvergangsregler(regler: string[]): Promise<void> {
    for (const regel of regler) {
      await this.overgangsregler.getByRole("checkbox", { name: regel, exact: true }).check();
    }
  }

  async fjernOvergangsregler(regler: string[]): Promise<void> {
    for (const regel of regler) {
      await this.overgangsregler.getByRole("checkbox", { name: regel, exact: true }).uncheck();
    }
  }

  /**
   * Verifiser at nøyaktig de oppgitte overgangsreglene er avkrysset
   */
  async verifiserAvkryssedeOvergangsregler(forventet: string[]): Promise<void> {
    await expect(this.overgangsregler).toBeVisible();
    await expect(this.overgangsregler.getByRole("checkbox", { checked: true })).toHaveCount(forventet.length);
    for (const regel of forventet) {
      await expect(this.overgangsregler.getByRole("checkbox", { name: regel, exact: true })).toBeChecked();
    }
  }

  async verifiserFeilmelding(tekst: string): Promise<void> {
    await expect(this.overgangsregler.getByText(tekst, { exact: true })).toBeVisible();
  }

  async verifiserIngenFeilmelding(tekster: string[]): Promise<void> {
    for (const tekst of tekster) {
      await expect(this.overgangsregler.getByText(tekst, { exact: true })).toHaveCount(0);
    }
  }

  async verifiserKanFortsette(): Promise<void> {
    await expect(this.bekreftOgFortsettKnapp).toBeEnabled();
  }

  async verifiserKanIkkeFortsette(): Promise<void> {
    await expect(this.bekreftOgFortsettKnapp).toBeDisabled();
  }

  /**
   * Klikk «Bekreft og fortsett» og returner det som sendes i POST /api/mottatteopplysninger/{id}
   */
  async bekreftOgHentMottatteOpplysninger(): Promise<MottatteOpplysningerRequest> {
    const request = this.page.waitForRequest(
      (req) => req.method() === "POST" && new URL(req.url()).pathname.startsWith("/api/mottatteopplysninger/"),
    );
    await this.bekreftOgFortsettKnapp.click();
    const payload = (await request).postDataJSON() as MottatteOpplysningerRequest;
    await expect(this.aktivtSteg.getByRole("heading", { name: "Godkjenn utpeking" })).toBeVisible();
    return payload;
  }

  async bekreftOgFortsett(): Promise<void> {
    await this.bekreftOgFortsettKnapp.click();
  }

  /**
   * Bekreft godkjenningen av utpekingen i steget «Godkjenn utpeking»
   */
  async godkjennUtpeking(): Promise<void> {
    await expect(this.aktivtSteg.getByRole("heading", { name: "Godkjenn utpeking" })).toBeVisible();
    await this.aktivtSteg.getByRole("button", { name: "Bekreft", exact: true }).click();
  }

  /**
   * Fyll ut påkrevde felt i steget «Avvis utpeking»
   */
  async fyllUtAvvisning(begrunnelse: string, anmodningOmMerInformasjon: boolean): Promise<void> {
    await expect(this.aktivtSteg.getByRole("heading", { name: "Avvis utpeking — informasjon til SED" })).toBeVisible();
    await this.aktivtSteg.getByLabel("Begrunnelse til utenlandsk myndighet (engelsk)").fill(begrunnelse);
    await this.aktivtSteg
      .getByRole("radiogroup", { name: "Anmodning om mer informasjon vil bli sendt" })
      .getByRole("radio", { name: anmodningOmMerInformasjon ? "Ja" : "Nei", exact: true })
      .check();
  }

  async skrivYtterligereInformasjon(tekst: string): Promise<void> {
    await this.aktivtSteg.getByLabel("Ytterligere informasjon (valgfri)").fill(tekst);
  }

  async forhåndsvisSed(): Promise<void> {
    await this.aktivtSteg.getByRole("link", { name: "SED A004" }).dispatchEvent("mousedown");
  }

  async verifiserAvvisningFeilmeldinger(tekster: string[]): Promise<void> {
    for (const tekst of tekster) {
      await expect(
        this.aktivtSteg.getByText(tekst, { exact: true }),
        `Fant ikke feilmeldingen «${tekst}»`,
      ).toBeVisible();
    }
  }

  async verifiserKanSendeSed(kanSende: boolean): Promise<void> {
    const knapp = this.aktivtSteg.getByRole("button", { name: "Avslutt og send SED", exact: true });
    if (kanSende) {
      await expect(knapp, "«Avslutt og send SED» skal være aktiv").toBeEnabled();
    } else {
      await expect(knapp, "«Avslutt og send SED» skal ikke være aktiv").toBeDisabled();
    }
  }

  async avsluttOgSendSed(): Promise<void> {
    await this.aktivtSteg.getByRole("button", { name: "Avslutt og send SED", exact: true }).click();
  }
}
