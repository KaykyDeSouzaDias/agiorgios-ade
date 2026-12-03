import { readFileSync } from "node:fs";
import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { policy } from "../policy.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

const REPORT = ".jscpd-report/jscpd-report.json";

interface JscpdReport {
  statistics: { total: { percentage: number; clones: number } };
  duplicates: {
    firstFile: { name: string; start: number };
    secondFile: { name: string };
    lines: number;
  }[];
}

export function parseJscpd(json: string): { percentage: number; findings: GateFinding[] } {
  const report = JSON.parse(json) as JscpdReport;
  const findings = report.duplicates.map((d) => ({
    file: d.firstFile.name,
    line: d.firstFile.start,
    rule: "duplicated-code",
    message: `${d.lines} lines also in ${d.secondFile.name}`,
  }));
  return { percentage: report.statistics.total.percentage, findings };
}

export const duplication: GateDef = {
  id: "duplication",
  title: "Duplicated Code",
  command: "pnpm exec jscpd",
  quick: true,
  cacheable: true,
  run() {
    const base = baseOf(duplication);
    const run = exec("pnpm", ["exec", "jscpd", ...policy.duplication.scanned, "--silent"]);
    let report: string;
    try {
      report = readFileSync(REPORT, "utf8");
    } catch {
      return erroredResult(base, `jscpd wrote no report (exit ${run.code}): ${run.stderr.trim()}`);
    }
    const { percentage, findings } = parseJscpd(report);
    const over = percentage > policy.duplication.maxPercentage ? findings : [];
    return passedOrFailed(
      base,
      over,
      `${percentage}% duplicated (limit ${policy.duplication.maxPercentage}%)`,
    );
  },
};
