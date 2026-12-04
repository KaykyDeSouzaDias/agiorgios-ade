import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";

const css = readFileSync("src/index.css", "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  const body = css.slice(start, css.indexOf("}", start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)) out[m[1] ?? ""] = m[2] ?? "";
  return out;
}

const marble = block(":root");
const nox = { ...marble, ...block(".dark") };
const PANELS = ["crimson", "gold", "steel", "marble", "obsidian", "terminal"] as const;

describe.each([
  ["Marble", marble],
  ["Nox", nox],
])("%s theme", (_name, theme) => {
  it("keeps text on the canvas at AAA", () => {
    expect(contrast(theme["canvas"] ?? "", theme["ink"] ?? "")).toBeGreaterThanOrEqual(7);
  });

  it.each(PANELS)("keeps text on the %s panel at AA", (panel) => {
    expect(contrast(theme[panel] ?? "", theme[`on-${panel}`] ?? "")).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each([
  ["Marble", marble],
  ["Nox", nox],
])("%s focus ring", (_name, theme) => {
  // The ring is drawn in the panel's text color (--surface-ink) over the panel: WCAG 1.4.11 needs 3:1.
  it.each(PANELS)("is at least 3:1 on the %s panel", (panel) => {
    expect(contrast(theme[panel] ?? "", theme[`on-${panel}`] ?? "")).toBeGreaterThanOrEqual(3);
  });

  it("is at least 3:1 on the canvas", () => {
    expect(contrast(theme["canvas"] ?? "", theme["ink"] ?? "")).toBeGreaterThanOrEqual(3);
  });
});

describe("tokens", () => {
  it("pairs the terminal panel with the obsidian fill", () => {
    expect(marble["terminal"]).toBe(marble["obsidian"]);
    expect(nox["terminal"]).toBe("#0a0a0b");
  });

  it("uses pure black and white text only", () => {
    expect(marble["ink"]).toBe("#000000");
    expect(nox["ink"]).toBe("#ffffff");
  });
});
