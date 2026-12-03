/** Terminal report: one line per gate, details for what failed. Prints only contract fields. */
import { policy } from "./policy.ts";
import type { GateResult } from "./result.ts";

const ICON = { passed: "✅", failed: "❌", errored: "⚠️ " } as const;

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function details(result: GateResult): string[] {
  const lines: string[] = [];
  if (result.errorMessage) lines.push(`    ${result.errorMessage}`);
  const shown = result.findings.slice(0, policy.report.maxItemsPerGate);
  for (const f of shown)
    lines.push(`    ${f.file}${f.line === null ? "" : `:${f.line}`}  [${f.rule}] ${f.message}`);
  const hidden = result.findings.length - shown.length;
  if (hidden > 0) lines.push(`    … and ${hidden} more (run \`${result.command}\`)`);
  for (const note of result.notes.slice(0, policy.report.maxItemsPerGate))
    lines.push(`    note: ${note}`);
  return lines;
}

export function formatReport(results: readonly GateResult[], notRun: readonly string[]): string {
  const lines = ["", "Quality gates", "─────────────"];
  for (const result of results) {
    lines.push(
      `${ICON[result.status]} ${result.title} — ${result.summary} (${seconds(result.durationMs)})`,
    );
    if (result.status !== "passed") lines.push(...details(result));
    else for (const note of result.notes) lines.push(`    note: ${note}`);
  }
  const failed = results.filter((r) => r.status !== "passed").length;
  lines.push("", failed === 0 ? "All gates passed." : `${failed} gate(s) did not pass.`);
  if (notRun.length > 0) lines.push(`Did not run (not counted as approved): ${notRun.join(", ")}.`);
  return lines.join("\n");
}
