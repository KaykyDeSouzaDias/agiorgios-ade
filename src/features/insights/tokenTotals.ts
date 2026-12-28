import { currentLocale } from "@/lib/i18n";
import type { SessionUsage, Tokens } from "@/lib/insights";

const NONE: Tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

function add(a: Tokens, b: Tokens): Tokens {
  return {
    input: a.input + b.input,
    output: a.output + b.output,
    cacheRead: a.cacheRead + b.cacheRead,
    cacheWrite: a.cacheWrite + b.cacheWrite,
  };
}

const size = (t: Tokens) => t.input + t.output + t.cacheRead + t.cacheWrite;

export interface TokenRow {
  key: string;
  tokens: Tokens;
}

const largestFirst = (rows: TokenRow[]) => rows.sort((a, b) => size(b.tokens) - size(a.tokens));

/** One row per session, the biggest spender first. */
export function bySession(usage: SessionUsage[]): TokenRow[] {
  return largestFirst(
    usage.map(({ sessionId, models }) => ({ key: sessionId, tokens: models.reduce(add, NONE) })),
  );
}

/** One row per model across the sessions. */
export function byModel(usage: SessionUsage[]): TokenRow[] {
  const totals = new Map<string, Tokens>();
  for (const { model, ...tokens } of usage.flatMap((s) => s.models)) {
    totals.set(model, add(totals.get(model) ?? NONE, tokens));
  }
  return largestFirst([...totals].map(([key, tokens]) => ({ key, tokens })));
}

/** "950", "12K", "3.4M" in the active language. */
export function formatTokens(count: number): string {
  return new Intl.NumberFormat(currentLocale(), {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count);
}
