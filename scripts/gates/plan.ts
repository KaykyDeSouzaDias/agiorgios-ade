import type { GateDef, Profile } from "./gate.ts";

export interface GateSelection {
  /** Gates to run now. */
  run: GateDef[];
  /** Gates the profile does not cover; the report lists them. */
  skipped: GateDef[];
}

/** `full` runs everything; `quick` (every push) only what is cheap and catches the common error. */
export function selectGates(
  gates: readonly GateDef[],
  profile: Profile,
  only?: string,
): GateSelection {
  if (only) return { run: gates.filter((gate) => gate.id === only), skipped: [] };
  if (profile === "full") return { run: [...gates], skipped: [] };
  return { run: gates.filter((gate) => gate.quick), skipped: gates.filter((gate) => !gate.quick) };
}

/** What each run records: which commit, which profile, did it pass. The Claude Code hook reads it. */
export interface RunRecord {
  sha: string;
  /** False if there were uncommitted changes: the result does not belong to the commit. */
  clean: boolean;
  profile: Profile;
  passed: boolean;
}

export function parseRunRecord(raw: unknown): RunRecord | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { sha, clean, profile, passed } = raw as Record<string, unknown>;
  if (typeof sha !== "string" || typeof clean !== "boolean" || typeof passed !== "boolean")
    return null;
  return profile === "quick" || profile === "full" ? { sha, clean, profile, passed } : null;
}

/** The record is valid only for the same commit, clean tree at both ends, green, and covering the wanted profile. */
export function isFreshRecord(
  record: RunRecord | null,
  head: string,
  cleanNow: boolean,
  wanted: Profile,
): boolean {
  if (!record || !record.clean || !cleanNow || record.sha !== head || !record.passed) return false;
  return wanted === "quick" || record.profile === "full";
}
