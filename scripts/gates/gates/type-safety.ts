import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

const TSC_LINE = /^(.+?)\((\d+),\d+\): error (TS\d+): (.+)$/;

/** Parses `tsc --pretty false` output into findings. */
export function parseTsc(output: string): GateFinding[] {
  const findings: GateFinding[] = [];
  for (const line of output.split(/\r?\n/)) {
    const match = TSC_LINE.exec(line);
    if (match) {
      findings.push({
        file: match[1] ?? "",
        line: Number(match[2]),
        rule: match[3] ?? "",
        message: match[4] ?? "",
      });
    }
  }
  return findings;
}

export const typeSafety: GateDef = {
  id: "type-safety",
  title: "Type Safety",
  command: "pnpm typecheck",
  quick: true,
  cacheable: true,
  run() {
    const base = baseOf(typeSafety);
    const run = exec("pnpm", ["exec", "tsc", "--noEmit", "--pretty", "false"]);
    const findings = parseTsc(run.stdout + run.stderr);
    if (run.code !== 0 && findings.length === 0) {
      return erroredResult(base, `tsc exited with ${run.code} and reported no errors`);
    }
    return passedOrFailed(base, findings, `${findings.length} errors`);
  },
};
