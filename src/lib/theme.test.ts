import { afterEach, describe, expect, it, vi } from "vitest";
import { currentTheme, initTheme, resolveTheme, setTheme } from "./theme";

afterEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
});

function prefersDark(dark: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: dark }));
}

describe("theme", () => {
  it("falls back to the OS preference, then Marble", () => {
    prefersDark(true);
    expect(resolveTheme()).toBe("nox");
    prefersDark(false);
    expect(resolveTheme()).toBe("marble");
  });

  it("setTheme applies and persists; a saved choice beats the OS", () => {
    prefersDark(false);
    setTheme("nox");
    expect(currentTheme()).toBe("nox");
    expect(localStorage.getItem("agiorgios.theme")).toBe("nox");
    expect(resolveTheme()).toBe("nox");
  });

  it("initTheme applies the resolved theme", () => {
    prefersDark(false);
    localStorage.setItem("agiorgios.theme", "nox");
    initTheme();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("ignores junk values and survives unavailable storage", () => {
    prefersDark(false);
    localStorage.setItem("agiorgios.theme", "purple");
    expect(resolveTheme()).toBe("marble");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(resolveTheme()).toBe("marble");
    setTheme("nox");
    expect(currentTheme()).toBe("nox");
    vi.restoreAllMocks();
  });
});
