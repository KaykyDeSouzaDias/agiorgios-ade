export type Theme = "marble" | "nox";

const KEY = "agiorgios.theme";

function stored(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "marble" || value === "nox" ? value : null;
  } catch {
    return null;
  }
}

/** Saved choice, else the OS preference, else Marble. */
export function resolveTheme(): Theme {
  const saved = stored();
  if (saved) return saved;
  const dark =
    typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  return dark ? "nox" : "marble";
}

export function currentTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "nox" : "marble";
}

/** Applies the theme to the root element and remembers it. */
export function setTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "nox");
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage unavailable: the theme still applies for this run.
  }
}

/** Call before the first render so the app never flashes the wrong theme. */
export function initTheme(): void {
  document.documentElement.classList.toggle("dark", resolveTheme() === "nox");
}
