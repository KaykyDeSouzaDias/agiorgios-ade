// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  decideStatus,
  erroredResult,
  exitCodeFor,
  parseGateResult,
  passedOrFailed,
} from "./result.ts";

const base = { gate: "x", title: "X", command: "pnpm x" };
const finding = { file: "a.ts", line: 1, rule: "r", message: "m" };

describe("result contract", () => {
  it("fails on any finding and passes on none", () => {
    expect(decideStatus([])).toBe("passed");
    expect(decideStatus([finding])).toBe("failed");
  });

  it("exits 0 only when every gate passed; errored counts as a failure", () => {
    expect(exitCodeFor(["passed", "passed"])).toBe(0);
    expect(exitCodeFor(["passed", "failed"])).toBe(1);
    expect(exitCodeFor(["passed", "errored"])).toBe(1);
  });

  it("builds an errored result with the reason", () => {
    const result = erroredResult(base, "tool missing");
    expect(result.status).toBe("errored");
    expect(result.errorMessage).toBe("tool missing");
  });

  it("round-trips a valid result and rejects an invalid one", () => {
    const result = passedOrFailed(base, [], "ok");
    expect(parseGateResult(JSON.parse(JSON.stringify(result)))).toEqual(result);
    expect(parseGateResult({ ...result, status: "weird" })).toBeNull();
    expect(parseGateResult(null)).toBeNull();
  });
});
