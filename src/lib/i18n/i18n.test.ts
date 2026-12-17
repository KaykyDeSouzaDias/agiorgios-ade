import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, currentLocale, interpolate, locales, setLocale, t } from "./index";
import { en } from "./en";

afterEach(() => setLocale(DEFAULT_LOCALE));

describe("i18n", () => {
  it("speaks English by default", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(t("shell.rail.home")).toBe("Home");
  });

  it("switches the active locale", () => {
    setLocale("pt-BR");
    expect(t("shell.rail.home")).toBe("Início");
  });

  it("exposes the active locale for Intl formatters", () => {
    expect(currentLocale()).toBe("en");
    setLocale("pt-BR");
    expect(currentLocale()).toBe("pt-BR");
  });

  it("fills placeholders and keeps unknown ones", () => {
    expect(interpolate("{a}-{b}", { a: 1 })).toBe("1-{b}");
  });

  it("passes params through t without touching plain messages", () => {
    expect(t("app.name", { x: 1 })).toBe("Agiorgios");
  });

  it("has no empty messages in any locale", () => {
    for (const dictionary of Object.values(locales)) {
      for (const value of Object.values(dictionary)) expect(value.length).toBeGreaterThan(0);
    }
  });

  it("keeps the same placeholders in every translation", () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [key, message] of Object.entries(en)) {
      for (const dictionary of Object.values(locales)) {
        expect(placeholders(dictionary[key as keyof typeof en]), key).toBe(placeholders(message));
      }
    }
  });
});
