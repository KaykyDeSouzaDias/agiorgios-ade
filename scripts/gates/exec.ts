import { spawnSync } from "node:child_process";
import process from "node:process";

export interface ExecResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

const MAX_BUFFER = 256 * 1024 * 1024;

/** Runs a command with an argument array (never a shell string) and captures its output. */
export function exec(command: string, args: string[], cwd?: string): ExecResult {
  // `pnpm` is a .cmd shim on Windows, which spawnSync can only start through a shell. The
  // arguments passed here are fixed by the gates, never user input.
  const shell = process.platform === "win32" && command === "pnpm";
  const run = spawnSync(command, args, { encoding: "utf8", maxBuffer: MAX_BUFFER, shell, cwd });
  if (run.error) throw new Error(`could not run ${command}: ${run.error.message}`);
  return { code: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** Same, but streams the output to the terminal (for the full test suite and builds). */
export function execInherit(command: string, args: string[]): number | null {
  const shell = process.platform === "win32" && command === "pnpm";
  return spawnSync(command, args, { stdio: "inherit", shell }).status;
}

export const CARGO_MANIFEST = "src-tauri/Cargo.toml";
