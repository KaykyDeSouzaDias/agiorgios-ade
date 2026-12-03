import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

interface KnipItem {
  name: string;
  line?: number;
}

interface KnipFile {
  file: string;
  [category: string]: unknown;
}

/** Knip groups issues per file and category (unused exports, types, dependencies...). */
export function parseKnip(json: string): GateFinding[] {
  const report = JSON.parse(json) as { files?: string[]; issues?: KnipFile[] };
  const findings: GateFinding[] = (report.files ?? []).map((file) => ({
    file,
    line: null,
    rule: "unused-file",
    message: "file is not reachable from any entry point",
  }));
  for (const issue of report.issues ?? []) {
    for (const [category, value] of Object.entries(issue)) {
      if (category === "file" || !Array.isArray(value)) continue;
      for (const item of value as KnipItem[]) {
        findings.push({
          file: issue.file,
          line: item.line ?? null,
          rule: `unused-${category}`,
          message: item.name,
        });
      }
    }
  }
  return findings;
}

export const deadCode: GateDef = {
  id: "dead-code",
  title: "Dead Code",
  command: "pnpm exec knip",
  quick: false,
  cacheable: true,
  run() {
    const base = baseOf(deadCode);
    const run = exec("pnpm", ["exec", "knip", "--reporter", "json", "--no-exit-code"]);
    if (!run.stdout.trim())
      return erroredResult(base, `knip produced no output: ${run.stderr.trim()}`);
    const findings = parseKnip(run.stdout);
    return passedOrFailed(
      base,
      findings,
      `${findings.length} unused files, exports or dependencies`,
    );
  },
};
