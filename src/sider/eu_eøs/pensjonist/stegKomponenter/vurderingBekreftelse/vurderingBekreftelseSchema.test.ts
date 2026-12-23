import { describe, expect, it } from "vitest";
import "../../../../../setupYup";
import vurdering_bekreftelse, { FRITEKST_INNLEDNING, STANDARD_INNLEDNING } from "./vurderingBekreftelseSchema";

const erGyldig = (
  innledningValg: string,
  innledningFritekst: string | null,
  trygdeavgiftFritekst: string | null = "",
) => vurdering_bekreftelse.isValidSync({ innledningValg, innledningFritekst, trygdeavgiftFritekst });

describe("vurderingBekreftelseSchema", () => {
  it("godtar tom innledning når standardtekst er valgt", () => {
    expect(erGyldig(STANDARD_INNLEDNING, "")).toBe(true);
    expect(erGyldig(STANDARD_INNLEDNING, null)).toBe(true);
  });

  it.each(["", null, '<div class="ql-fritekst"><p><br></p><p><br></p></div>'])(
    "avviser fritekst uten innhold: %s",
    (innledningFritekst) => {
      expect(erGyldig(FRITEKST_INNLEDNING, innledningFritekst)).toBe(false);
    },
  );

  it("teller byte, så æ, ø og å teller dobbelt", () => {
    expect(erGyldig(FRITEKST_INNLEDNING, "å".repeat(2000), "å".repeat(2000))).toBe(true);
    expect(erGyldig(FRITEKST_INNLEDNING, "å".repeat(2001))).toBe(false);
    expect(erGyldig(STANDARD_INNLEDNING, "", "å".repeat(2001))).toBe(false);
  });
});
