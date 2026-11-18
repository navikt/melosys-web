import { describe, expect, it } from "vitest";
import type { ValidationError } from "yup";
import periodeSchema from "./periodeSchema";

const getErrors = async (values: Record<string, unknown>): Promise<string[]> => {
  try {
    await periodeSchema.validate(values, { abortEarly: false });
    return [];
  } catch (error) {
    return (error as ValidationError).inner.map((e) => {
      const msg = (e as any).message;
      return typeof msg === "object" ? msg.melding : msg;
    });
  }
};

describe("periodeSchema (trygdeavtale)", () => {
  it("godtar en gyldig periode", async () => {
    expect(await getErrors({ lovvalgsperiodeFom: "01.01.2024", lovvalgsperiodeTom: "31.12.2024" })).toEqual([]);
  });

  it("krever fom", async () => {
    const errors = await getErrors({ lovvalgsperiodeFom: undefined, lovvalgsperiodeTom: "31.12.2024" });
    expect(errors.some((e) => e.includes("Må fylles ut"))).toBe(true);
  });

  it("krever tom", async () => {
    const errors = await getErrors({ lovvalgsperiodeFom: "01.01.2024", lovvalgsperiodeTom: undefined });
    expect(errors.some((e) => e.includes("Må fylles ut"))).toBe(true);
  });

  it("avviser tom før fom", async () => {
    expect(await getErrors({ lovvalgsperiodeFom: "01.01.2024", lovvalgsperiodeTom: "31.12.2023" })).not.toEqual([]);
  });
});
