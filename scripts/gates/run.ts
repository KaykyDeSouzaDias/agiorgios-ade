/**
 * Local gate runner: `pnpm gates` (full) and `pnpm gates:quick` (pre-push hook). Runs the gates one
 * at a time, never stopping at the first failure, and prints one report. Exits 1 if any gate does
 * not pass. `--fresh` ignores the cache, `--only <id>` runs a single gate.
 *
 * A gate that passed is not rerun while the files it reads are unchanged (cache.ts). A green run of
 * the same commit with a clean tree (`gate-results/.run.json`) is reused whole: `full` covers `quick`.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import process from "node:process";
import {
  combineHash,
  inputsFor,
  lookupCached,
  parseCache,
  remember,
  type GateCache,
} from "./cache.ts";
import { exec } from "./exec.ts";
import { formatReport } from "./format.ts";
import type { GateDef, Profile } from "./gate.ts";
import { isFreshRecord, parseRunRecord, selectGates, type RunRecord } from "./plan.ts";
import { NOT_RUN_LOCALLY, GATES } from "./registry.ts";
import { erroredResult, exitCodeFor, type GateResult } from "./result.ts";

const DIR = "gate-results";
const RECORD_FILE = `${DIR}/.run.json`;
const CACHE_FILE = `${DIR}/.cache.json`;

const args = process.argv.slice(2);
const profile: Profile = args.includes("--quick") ? "quick" : "full";
const useCache = !args.includes("--fresh");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function writeJson(file: string, value: unknown): void {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2));
}

function git(...gitArgs: string[]): string {
  const run = exec("git", gitArgs);
  return run.code === 0 ? run.stdout.trim() : "";
}

/** Hash of the files a gate reads, or `null` if it cannot be computed (then the gate just runs). */
function inputHash(gate: string): string | null {
  try {
    const files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
      .split("\0")
      .filter(Boolean);
    const hashes = new Map<string, string>();
    for (const path of inputsFor(gate, files)) {
      try {
        if (statSync(path).isFile())
          hashes.set(path, createHash("sha256").update(readFileSync(path)).digest("hex"));
      } catch {
        // deleted in the working tree: not an input
      }
    }
    return combineHash(gate, [...hashes.keys()], (path) => hashes.get(path) ?? "", process.version);
  } catch {
    return null;
  }
}

function runOne(gate: GateDef, cache: GateCache): { result: GateResult; cache: GateCache } {
  const key = gate.id === "testing" ? `${gate.id}:${profile}` : gate.id;
  const hash = useCache && gate.cacheable ? inputHash(gate.id) : null;
  const cached = hash === null ? null : lookupCached(cache, key, hash);
  if (cached) {
    console.log(
      `\n==> ${gate.title}: reused (no file it reads changed since it last passed; --fresh forces a rerun)`,
    );
    return { result: cached, cache };
  }

  console.log(`\n==> ${gate.title} (${gate.command})`);
  const started = Date.now();
  let result: GateResult;
  try {
    result = gate.run(profile);
  } catch (error) {
    const base = { gate: gate.id, title: gate.title, command: gate.command };
    result = erroredResult(
      base,
      `the gate broke: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  result = { ...result, durationMs: Date.now() - started };

  // Only cache if the files did not change while the gate ran.
  const unchanged = hash !== null && inputHash(gate.id) === hash;
  return { result, cache: unchanged ? remember(cache, result, hash, key) : cache };
}

function main(): void {
  const head = git("rev-parse", "HEAD");
  const clean = git("status", "--porcelain") === "";
  if (!clean)
    console.warn("Uncommitted changes: the gates evaluate the working tree, not only the commit.");

  const selection = selectGates(GATES, profile, only);
  const record = parseRunRecord(readJson(RECORD_FILE));
  if (!only && useCache && isFreshRecord(record, head, clean, profile)) {
    console.log(
      `Green result already recorded for ${head.slice(0, 7)} with a clean tree. Use --fresh to run everything again.`,
    );
    process.exitCode = 0;
    return;
  }

  let cache = parseCache(readJson(CACHE_FILE));
  const results: GateResult[] = [];
  for (const gate of selection.run) {
    const outcome = runOne(gate, cache);
    cache = outcome.cache;
    results.push(outcome.result);
  }
  writeJson(CACHE_FILE, cache);

  const exitCode = exitCodeFor(results.map((r) => r.status));
  if (!only) {
    const next: RunRecord = { sha: head, clean, profile, passed: exitCode === 0 };
    writeJson(RECORD_FILE, next);
  }
  const notRun = [...selection.skipped.map((g) => g.title), ...NOT_RUN_LOCALLY];
  console.log(formatReport(results, notRun));
  if (profile === "quick" && !only) console.log("Run `pnpm gates` for the full profile.");
  process.exitCode = exitCode;
}

main();
