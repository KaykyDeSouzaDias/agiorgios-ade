/**
 * A gate that passed does not run again while the files it reads are identical. The key is a hash
 * of file contents (not of the commit), so it also works with a dirty tree and survives a rebase.
 * Only `passed` results are stored: a red gate always reruns.
 */
import { createHash } from "node:crypto";
import { parseGateResult, type GateResult } from "./result.ts";

interface CacheEntry {
  hash: string;
  result: GateResult;
}

export type GateCache = Record<string, CacheEntry>;

const NEVER_INPUT = [
  "gate-results/",
  "coverage/",
  ".jscpd-report/",
  "node_modules/",
  "src-tauri/target/",
  "src-tauri/gen/",
];
const NON_CODE = ["docs/", ".github/", ".claude/", ".husky/"];
const MANIFESTS = [
  "package.json",
  "pnpm-lock.yaml",
  "src-tauri/Cargo.toml",
  "src-tauri/Cargo.lock",
];

const startsWithAny = (path: string, prefixes: readonly string[]) =>
  prefixes.some((prefix) => path.startsWith(prefix));

/**
 * Files a gate reads. By default the whole repository minus documentation and CI files; Code Style
 * also reads those (Prettier formats docs), and Lockfile reads only manifests. When in doubt the
 * scope is the larger one: too narrow a scope would be a false pass.
 */
export function inputsFor(gate: string, files: readonly string[]): string[] {
  const candidates = files.filter((path) => !startsWithAny(path, NEVER_INPUT));
  if (gate === "code-style") return candidates;
  if (gate === "lockfile") return candidates.filter((path) => MANIFESTS.includes(path));
  return candidates.filter((path) => !startsWithAny(path, NON_CODE) && !path.endsWith(".md"));
}

/** Stable hash: gate name, environment (Node version) and the path + hash of each file read. */
export function combineHash(
  gate: string,
  paths: readonly string[],
  hashOf: (path: string) => string,
  environment: string,
): string {
  const hash = createHash("sha256");
  hash.update(`${gate}\0${environment}\0`);
  for (const path of [...paths].sort()) hash.update(`${path}\0${hashOf(path)}\0`);
  return hash.digest("hex");
}

/** Reads the cache file; anything unreadable or invalid is dropped, never trusted. */
export function parseCache(raw: unknown): GateCache {
  if (typeof raw !== "object" || raw === null) return {};
  const cache: GateCache = {};
  for (const [key, entry] of Object.entries(raw)) {
    const record = entry as { hash?: unknown; result?: unknown } | null;
    const result = parseGateResult(record?.result);
    if (
      typeof record?.hash === "string" &&
      result?.status === "passed" &&
      result.gate === key.split(":")[0]
    ) {
      cache[key] = { hash: record.hash, result };
    }
  }
  return cache;
}

export function lookupCached(cache: GateCache, key: string, hash: string): GateResult | null {
  const entry = cache[key];
  return entry && entry.hash === hash ? entry.result : null;
}

/** Stores a passed gate; a gate that did not pass loses its old entry (a stale green never stays). */
export function remember(
  cache: GateCache,
  result: GateResult,
  hash: string,
  key: string = result.gate,
): GateCache {
  const rest = Object.fromEntries(Object.entries(cache).filter(([name]) => name !== key));
  return result.status === "passed" ? { ...rest, [key]: { hash, result } } : rest;
}
