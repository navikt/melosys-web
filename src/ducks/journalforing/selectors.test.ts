import { describe, it, expect } from "vitest";
import * as selectors from "./selectors";
import * as DucksTestUtils from "../test-utils";
import { STATUS } from "../../services";

const lagState = (data: any = {}) =>
  DucksTestUtils.lagState({
    journalforing: { status: STATUS.OK, data },
  });

describe("journalforing selectors", () => {
  it("JournalforingAlle returnerer data eller tom objekt", () => {
    expect(selectors.JournalforingAlle(lagState(null))).toEqual({});
    expect(selectors.JournalforingAlle(lagState({ brukerID: "123" }))).toEqual({ brukerID: "123" });
  });
});
