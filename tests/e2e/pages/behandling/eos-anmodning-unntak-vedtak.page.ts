import { expect, Locator, Page } from "@playwright/test";
import { EosArbeidFlereLandPage } from "./eos-arbeid-flere-land.page";

/**
 * Page Object for «Vedtak unntaksbestemmelse» i EU/EØS Utsendt arbeidstaker / skip / direkte til artikkel 16,
 * etter at svar på anmodning om unntak (A011/A002) er mottatt.
 * Stegnavigasjon og «Fatt vedtak» arves fra `EosArbeidFlereLandPage`.
 */
export class EosAnmodningUnntakVedtakPage extends EosArbeidFlereLandPage {
  constructor(page: Page) {
    super(page);
  }

  private get vedtakssteg(): Locator {
    return this.page.locator(".stegFane--aktiv");
  }

  private get kopiTilArbeidsgiver(): Locator {
    return this.vedtakssteg.getByRole("checkbox", { name: "Send orienteringsbrev til arbeidsgiver/virksomhet" });
  }

  private get fattVedtakKnapp(): Locator {
    return this.vedtakssteg.getByRole("button", { name: "Fatt vedtak" });
  }

  async skrivFritekst(tekst: string): Promise<void> {
    await this.vedtakssteg.getByRole("textbox", { name: "Fritekstfelt til begrunnelse" }).fill(tekst);
  }

  async verifiserKopiTilArbeidsgiver(valgt: boolean): Promise<void> {
    if (valgt) {
      await expect(this.kopiTilArbeidsgiver, "Orienteringsbrev til arbeidsgiver skal være valgt").toBeChecked();
    } else {
      await expect(
        this.kopiTilArbeidsgiver,
        "Orienteringsbrev til arbeidsgiver skal ikke være valgt",
      ).not.toBeChecked();
    }
  }

  async verifiserKopiTilArbeidsgiverVises(synlig: boolean): Promise<void> {
    await expect(
      this.kopiTilArbeidsgiver,
      synlig ? "Valget for orienteringsbrev skal vises" : "Valget for orienteringsbrev skal ikke vises",
    ).toHaveCount(synlig ? 1 : 0);
  }

  async velgKopiTilArbeidsgiver(): Promise<void> {
    await this.kopiTilArbeidsgiver.check();
    await this.verifiserKopiTilArbeidsgiver(true);
  }

  async velgKopiTilArbeidsgiverOgVentPåKontroll(): Promise<void> {
    const [kontrollSvar] = await Promise.all([
      this.page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/kontroll/ferdigbehandling" &&
          response.request().method() === "POST" &&
          response.request().postDataJSON()?.kontrollerSomSkalIgnoreres?.length === 0,
      ),
      this.velgKopiTilArbeidsgiver(),
    ]);
    expect(kontrollSvar.ok(), "Kontrollen etter valg av orienteringsbrev skal lykkes").toBe(true);
  }

  async fjernKopiTilArbeidsgiver(): Promise<void> {
    await this.kopiTilArbeidsgiver.uncheck();
    await this.verifiserKopiTilArbeidsgiver(false);
  }

  async verifiserBrevmottakere(mottakere: string[]): Promise<void> {
    await expect(
      this.vedtakssteg.getByRole("table").locator("tbody tr td:nth-child(2)"),
      "Feil mottakere i brevlisten",
    ).toHaveText(mottakere);
  }

  async verifiserKontrollfeil(tekst: string, synlig: boolean): Promise<void> {
    const feil = this.page.locator(".feilmelding").getByText(tekst);
    if (synlig) {
      await expect(feil, `Fant ikke kontrollfeilen "${tekst}"`).toBeVisible();
    } else {
      await expect(feil, `Kontrollfeilen "${tekst}" skal ikke vises`).toBeHidden();
    }
  }

  async verifiserFattVedtakAktiv(aktiv: boolean): Promise<void> {
    if (aktiv) {
      await expect(this.fattVedtakKnapp, `"Fatt vedtak" skal være aktiv`).toBeEnabled();
    } else {
      await expect(this.fattVedtakKnapp, `"Fatt vedtak" skal ikke være aktiv`).toBeDisabled();
    }
  }
}
