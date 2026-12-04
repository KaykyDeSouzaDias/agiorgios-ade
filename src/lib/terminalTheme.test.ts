import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";
import { terminalTheme } from "./terminalTheme";

const ANSI = [
  "red",
  "green",
  "yellow",
  "blue",
  "magenta",
  "cyan",
  "white",
  "brightRed",
  "brightGreen",
  "brightYellow",
  "brightBlue",
  "brightMagenta",
  "brightCyan",
  "brightWhite",
] as const;

describe("terminalTheme", () => {
  it("is dark and keeps the foreground readable (AA)", () => {
    expect(
      contrast(terminalTheme.background ?? "", terminalTheme.foreground ?? ""),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it.each(ANSI)("keeps %s readable on the background (AA)", (name) => {
    expect(
      contrast(terminalTheme.background ?? "", terminalTheme[name] ?? ""),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
