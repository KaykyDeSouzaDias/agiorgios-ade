// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { GateDef } from "./gate.ts";
import { isFreshRecord, parseRunRecord, selectGates, type RunRecord } from "./plan.ts";

const gate = (id: string, quick: boolean): GateDef => ({
  id,
  title: id,
  command: id,
  quick,
  cacheable: true,
  run: () => {
    throw new Error("not called");
  },
});
const gates = [gate("a", true), gate("b", false), gate("c", true)];

describe("selectGates", () => {
  it("runs everything in the full profile", () => {
    expect(selectGates(gates, "full").run.map((g) => g.id)).toEqual(["a", "b", "c"]);
  });

  it("runs only quick gates in the quick profile and lists the others as skipped", () => {
    const selection = selectGates(gates, "quick");
    expect(selection.run.map((g) => g.id)).toEqual(["a", "c"]);
    expect(selection.skipped.map((g) => g.id)).toEqual(["b"]);
  });

  it("runs a single gate when asked", () => {
    expect(selectGates(gates, "quick", "b").run.map((g) => g.id)).toEqual(["b"]);
  });
});

describe("run record", () => {
  const record: RunRecord = { sha: "abc", clean: true, profile: "full", passed: true };

  it("is fresh for the same commit, clean tree, green, and a covered profile", () => {
    expect(isFreshRecord(record, "abc", true, "full")).toBe(true);
    expect(isFreshRecord(record, "abc", true, "quick")).toBe(true);
  });

  it("is stale for another commit, a dirty tree, a red run or a weaker profile", () => {
    expect(isFreshRecord(record, "def", true, "full")).toBe(false);
    expect(isFreshRecord(record, "abc", false, "full")).toBe(false);
    expect(isFreshRecord({ ...record, passed: false }, "abc", true, "full")).toBe(false);
    expect(isFreshRecord({ ...record, profile: "quick" }, "abc", true, "full")).toBe(false);
    expect(isFreshRecord(null, "abc", true, "quick")).toBe(false);
  });

  it("parses only well-formed records", () => {
    expect(parseRunRecord(record)).toEqual(record);
    expect(parseRunRecord({ ...record, profile: "other" })).toBeNull();
    expect(parseRunRecord("nope")).toBeNull();
  });
});
