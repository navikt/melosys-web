import { describe, expect, test } from "vitest";
import type { ValidationError } from "yup";
import { Dokument } from "../../../@types";
import journalforingSchema from "./journalforingSchema";

type HoveddokumentValues = Pick<Dokument, "tittel" | "logiskeVedlegg">;

interface ValidationContext {
  titlerUnderRedigering: string[];
}

/** Validerer bare hoveddokument, men med full sti slik at titlerUnderRedigering matcher som i skjemaet. */
const validerHoveddokument = (hoveddokument: HoveddokumentValues, context: ValidationContext) =>
  journalforingSchema.validateAt("hoveddokument", { hoveddokument }, { context, abortEarly: false });

const hentFeilmeldinger = async (hoveddokument: HoveddokumentValues, context: ValidationContext) => {
  try {
    await validerHoveddokument(hoveddokument, context);
    return [];
  } catch (error) {
    const validationError = error as ValidationError;
    const feil = validationError.inner?.length ? validationError.inner : [validationError];
    return feil.map((e) => {
      const msg = e.message as unknown;
      return typeof msg === "object" ? (msg as { melding: string }).melding : (msg as string);
    });
  }
};

describe("journalforingSchema - validering av dokumenttitler", () => {
  test("skal feile når hoveddokument er under redigering og ikke lagret", async () => {
    const feilmeldinger = await hentFeilmeldinger(
      { tittel: "", logiskeVedlegg: [] },
      { titlerUnderRedigering: ["hoveddokument.tittel"] },
    );

    expect(feilmeldinger).toContain("Du må lagre tittel på hoveddokument");
  });

  test("skal feile når vedlegg er under redigering og ikke lagret", async () => {
    const feilmeldinger = await hentFeilmeldinger(
      { tittel: "Søknad om medlemskap", logiskeVedlegg: [""] },
      { titlerUnderRedigering: ["hoveddokument.logiskeVedlegg[0]"] },
    );

    expect(feilmeldinger).toContain("Du må lagre tittel på vedlegg");
  });

  test("skal godta hoveddokument som ikke er under redigering", async () => {
    await expect(
      validerHoveddokument({ tittel: "Søknad om medlemskap", logiskeVedlegg: [] }, { titlerUnderRedigering: [] }),
    ).resolves.toBeDefined();
  });

  test("skal godta vedlegg som ikke er under redigering", async () => {
    await expect(
      validerHoveddokument(
        { tittel: "Søknad om medlemskap", logiskeVedlegg: ["Vedlegg 1", "Vedlegg 2"] },
        { titlerUnderRedigering: [] },
      ),
    ).resolves.toBeDefined();
  });

  test("skal kun kreve tittel, ikke lagring, når tom tittel ikke er under redigering", async () => {
    const feilmeldinger = await hentFeilmeldinger({ tittel: "", logiskeVedlegg: [] }, { titlerUnderRedigering: [] });

    expect(feilmeldinger).toEqual(["Velg dokumenttittel fra listen eller skriv din egen"]);
  });
});
