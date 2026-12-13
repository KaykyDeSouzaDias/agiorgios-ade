import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";

const css = readFileSync("src/index.css", "utf8");

const colors: Record<string, string> = {};
for (const m of css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/g))
  colors[m[1] ?? ""] = m[2] ?? "";

const SURFACES = ["void", "canvas", "surface"] as const;

function ratio(bg: string, fg: string): number {
  return contrast(colors[bg] ?? "", colors[fg] ?? "");
}

describe("Graphite Red V2 tokens", () => {
  it("uses the documented surface and accent values", () => {
    expect(colors["canvas"]).toBe("#14130f");
    expect(colors["surface"]).toBe("#1a1814");
    expect(colors["edge"]).toBe("#272521");
    expect(colors["primary"]).toBe("#c1121f");
    expect(colors["signal"]).toBe("#ef4444");
  });

  it.each(SURFACES)("keeps ink text on %s at AAA", (surface) => {
    expect(ratio(surface, "ink")).toBeGreaterThanOrEqual(7);
  });

  it.each(SURFACES)("keeps secondary (fog) text on %s at AA", (surface) => {
    expect(ratio(surface, "fog")).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SURFACES)("keeps the red signal readable on %s at AA", (surface) => {
    expect(ratio(surface, "signal")).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["primary", "on-primary"],
    ["paper", "on-paper"],
  ])("keeps text on the %s fill at AA", (fill, text) => {
    expect(ratio(fill, text)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["ok", "warn", "danger"])("keeps the %s status color readable on the canvas", (name) => {
    expect(ratio("canvas", name)).toBeGreaterThanOrEqual(4.5);
  });

  // The focus ring is drawn in ink over every surface: WCAG 1.4.11 needs 3:1.
  it.each(SURFACES)("draws the focus ring at 3:1 or better on %s", (surface) => {
    expect(ratio(surface, "ink")).toBeGreaterThanOrEqual(3);
  });

  it("keeps the 1px edges visible against the canvas", () => {
    expect(ratio("canvas", "edge-strong")).toBeGreaterThan(ratio("canvas", "edge"));
  });
});

describe("minimal scrollbar", () => {
  it("is a thin, track-less utility with a rounded Steel Border thumb", () => {
    const start = css.indexOf("@utility scrollbar-minimal");
    const block = css.slice(start, css.indexOf("\n}\n", start));
    expect(start).toBeGreaterThan(-1);
    expect(block).toContain("width: 6px");
    expect(block).toMatch(/scrollbar-track[\s\S]*background: transparent/);
    expect(block).toMatch(
      /scrollbar-thumb \{[^}]*var\(--color-edge-strong\)[^}]*border-radius: 9999px/,
    );
    expect(block).toMatch(/scrollbar-thumb:hover \{[^}]*var\(--color-fog\)/);
    expect(block).toMatch(/scrollbar-button \{[^}]*display: none/);
  });
});
