/** Glue with git and with the record of the last local run. No logic of its own: see plan.ts and guard.ts. */
import { readFileSync } from "node:fs";
import { exec } from "./exec.ts";
import { isFreshRecord, parseRunRecord } from "./plan.ts";

const RECORD_PATH = "gate-results/.run.json";

export interface RunOutput {
  ok: boolean;
  out: string;
}

export function run(command: string, args: string[]): RunOutput {
  try {
    const result = exec(command, args);
    return { ok: result.code === 0, out: result.stdout.trim() };
  } catch {
    return { ok: false, out: "" };
  }
}

export const currentBranch = (): string => run("git", ["branch", "--show-current"]).out;

export const isDirty = (): boolean => run("git", ["status", "--porcelain"]).out !== "";

/** Is there a green `full` record for exactly the current commit, with a clean tree? */
export function hasFreshFullReport(): boolean {
  try {
    const record = parseRunRecord(JSON.parse(readFileSync(RECORD_PATH, "utf8")));
    return isFreshRecord(record, run("git", ["rev-parse", "HEAD"]).out, !isDirty(), "full");
  } catch {
    return false;
  }
}
