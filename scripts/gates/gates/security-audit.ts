import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { policy } from "../policy.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

interface PnpmAdvisory {
  module_name: string;
  severity: string;
  title: string;
  url: string;
}

/** Splits advisories into failing (policy severities) and notes (everything else). */
export function splitBySeverity(items: { severity: string; finding: GateFinding }[]) {
  const failing: GateFinding[] = [];
  const notes: string[] = [];
  for (const { severity, finding } of items) {
    if ((policy.security.failOn as readonly string[]).includes(severity)) failing.push(finding);
    else notes.push(`${severity}: ${finding.file} — ${finding.message}`);
  }
  return { failing, notes };
}

export function parsePnpmAudit(json: string) {
  const report = JSON.parse(json) as { advisories?: Record<string, PnpmAdvisory> };
  return Object.values(report.advisories ?? {}).map((a) => ({
    severity: a.severity,
    finding: {
      file: a.module_name,
      line: null,
      rule: "pnpm-audit",
      message: `${a.title} (${a.url})`,
    },
  }));
}

interface CargoAuditReport {
  vulnerabilities: {
    list: {
      advisory: { id: string; title: string; cvss: string | null };
      package: { name: string };
    }[];
  };
}

/** cargo-audit gives no severity label for every advisory; every listed vulnerability fails. */
export function parseCargoAudit(json: string) {
  const report = JSON.parse(json) as CargoAuditReport;
  return report.vulnerabilities.list.map((v) => ({
    severity: "high",
    finding: { file: v.package.name, line: null, rule: v.advisory.id, message: v.advisory.title },
  }));
}

export const securityAudit: GateDef = {
  id: "security-audit",
  title: "Security: Dependency Audit",
  command: "pnpm audit && cargo audit",
  quick: false,
  cacheable: false,
  run() {
    const base = baseOf(securityAudit);
    const pnpm = exec("pnpm", ["audit", "--json"]);
    if (!pnpm.stdout.trim())
      return erroredResult(base, `pnpm audit produced no output: ${pnpm.stderr.trim()}`);
    const cargo = exec("cargo", ["audit", "--json", "--file", "src-tauri/Cargo.lock"]);
    if (!cargo.stdout.trim()) {
      return erroredResult(
        base,
        "cargo audit produced no output. Install it with `cargo install cargo-audit --locked`.",
      );
    }
    const { failing, notes } = splitBySeverity([
      ...parsePnpmAudit(pnpm.stdout),
      ...parseCargoAudit(cargo.stdout),
    ]);
    return passedOrFailed(base, failing, `${failing.length} high/critical advisories`, notes);
  },
};
