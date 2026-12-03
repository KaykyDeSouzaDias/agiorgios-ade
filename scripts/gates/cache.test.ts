// @vitest-environment node
import { describe, expect, it } from "vitest";
import { combineHash, inputsFor, lookupCached, parseCache, remember } from "./cache.ts";
import { passedOrFailed } from "./result.ts";

const base = { gate: "type-safety", title: "Type Safety", command: "pnpm typecheck" };
const passed = passedOrFailed(base, [], "ok");
const failed = passedOrFailed(base, [{ file: "a", line: null, rule: "r", message: "m" }], "1");

describe("gate inputs", () => {
  const files = [
    "src/a.ts",
    "docs/x.md",
    "README.md",
    ".github/x.yml",
    "pnpm-lock.yaml",
    "gate-results/x.json",
    "src-tauri/target/x",
  ];

  it("excludes tool output and, by default, documentation and CI", () => {
    expect(inputsFor("type-safety", files)).toEqual(["src/a.ts", "pnpm-lock.yaml"]);
  });

  it("code style also reads docs and CI, because Prettier formats them", () => {
    expect(inputsFor("code-style", files)).toEqual([
      "src/a.ts",
      "docs/x.md",
      "README.md",
      ".github/x.yml",
      "pnpm-lock.yaml",
    ]);
  });

  it("lockfile reads only manifests", () => {
    expect(inputsFor("lockfile", files)).toEqual(["pnpm-lock.yaml"]);
  });
});

describe("hash", () => {
  const hashOf = (path: string) => `h-${path}`;

  it("is stable regardless of file order and changes with content or environment", () => {
    const a = combineHash("g", ["x", "y"], hashOf, "v1");
    expect(combineHash("g", ["y", "x"], hashOf, "v1")).toBe(a);
    expect(combineHash("g", ["x", "y"], (p) => `changed-${p}`, "v1")).not.toBe(a);
    expect(combineHash("g", ["x", "y"], hashOf, "v2")).not.toBe(a);
  });
});

describe("cache", () => {
  it("stores only passed results and finds them by hash", () => {
    const cache = remember({}, passed, "h1");
    expect(lookupCached(cache, "type-safety", "h1")).toEqual(passed);
    expect(lookupCached(cache, "type-safety", "other")).toBeNull();
    expect(remember({}, failed, "h1")).toEqual({});
  });

  it("drops an old green entry when the gate no longer passes", () => {
    expect(remember(remember({}, passed, "h1"), failed, "h2")).toEqual({});
  });

  it("round-trips through JSON and discards invalid entries", () => {
    const cache = remember({}, passed, "h1");
    expect(parseCache(JSON.parse(JSON.stringify(cache)))).toEqual(cache);
    expect(parseCache({ "type-safety": { hash: "h", result: failed } })).toEqual({});
    expect(parseCache("junk")).toEqual({});
  });
});
