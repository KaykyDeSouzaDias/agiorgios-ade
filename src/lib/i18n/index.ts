import { en, type MessageKey } from "./en";
import { ptBR } from "./pt-BR";

export type { MessageKey };

type Params = Record<string, string | number>;

/** Every shipped locale. A new language is one more dictionary typed on `MessageKey`. */
export const locales = { en, "pt-BR": ptBR } as const;
export type Locale = keyof typeof locales;

/** English is the default; there is no language picker yet. */
export const DEFAULT_LOCALE: Locale = "en";

let current: Locale = DEFAULT_LOCALE;

export function setLocale(locale: Locale): void {
  current = locale;
}

/** The active locale as a BCP 47 tag, for `Intl` formatters. */
export function currentLocale(): Locale {
  return current;
}

/** Fills `{name}` placeholders. Unknown placeholders are left as written. */
export function interpolate(message: string, params: Params): string {
  return message.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

/** Looks up a message of the active locale by typed key. */
export function t(key: MessageKey, params?: Params): string {
  const message: string = locales[current][key];
  return params ? interpolate(message, params) : message;
}
