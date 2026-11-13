import { describe, it, expect } from "vitest";

import { FORSIDE_JOURNALFORINGS_FORM, SOKNAD, OPPRETT_NY_SAK } from "./form";

describe("form konstanter", () => {
  it("eksporterer formnavn-konstanter", () => {
    expect(FORSIDE_JOURNALFORINGS_FORM).toBe("journalforingsform");
    expect(SOKNAD).toBe("soknad");
    expect(OPPRETT_NY_SAK).toBe("opprett_ny_sak");
  });
});
