import { describe, expect, it } from "vitest";
import { interpolate, t } from "./index";
import { ptBR } from "./pt-BR";

describe("i18n", () => {
  it("returns the pt-BR message for a key", () => {
    expect(t("app.name")).toBe("Agiorgios");
  });

  it("fills placeholders and keeps unknown ones", () => {
    expect(interpolate("{a}-{b}", { a: 1 })).toBe("1-{b}");
  });

  it("passes params through t without touching plain messages", () => {
    expect(t("app.name", { x: 1 })).toBe("Agiorgios");
  });

  it("has no empty messages", () => {
    for (const value of Object.values(ptBR)) expect(value.length).toBeGreaterThan(0);
  });
});
