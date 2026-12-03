import { readFileSync } from "node:fs";
import { CARGO_MANIFEST, exec, execInherit } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { policy } from "../policy.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

const SUMMARY = "coverage/coverage-summary.json";

type Metric = keyof typeof policy.coverage;
interface CoverageSummary {
  total: Record<Metric, { pct: number }>;
}

/** One finding per coverage metric below the floor in `policy.coverage`. */
export function checkCoverage(summary: CoverageSummary): GateFinding[] {
  return (Object.keys(policy.coverage) as Metric[])
    .filter((metric) => summary.total[metric].pct < policy.coverage[metric])
    .map((metric) => ({
      file: "(all files)",
      line: null,
      rule: `coverage-${metric}`,
      message: `${summary.total[metric].pct}% is below the ${policy.coverage[metric]}% floor`,
    }));
}

export const testing: GateDef = {
  id: "testing",
  title: "Testing",
  command: "pnpm test && pnpm test:rust",
  quick: true,
  cacheable: true,
  run(profile) {
    const base = baseOf(testing);
    const findings: GateFinding[] = [];

    if (profile === "quick") {
      // Only the tests affected by what changed since origin/main; the full suite and the
      // coverage floor run in the full profile.
      const code = execInherit("pnpm", [
        "exec",
        "vitest",
        "run",
        "--changed",
        policy.commitMessages.baseRef,
        "--passWithNoTests",
      ]);
      if (code !== 0)
        findings.push({
          file: "vitest",
          line: null,
          rule: "test-failed",
          message: "affected tests failed",
        });
      return passedOrFailed(base, findings, "affected tests (no coverage)");
    }

    const vitest = execInherit("pnpm", [
      "exec",
      "vitest",
      "run",
      "--coverage",
      "--coverage.reporter=json-summary",
      "--coverage.reporter=text-summary",
    ]);
    if (vitest !== 0)
      findings.push({
        file: "vitest",
        line: null,
        rule: "test-failed",
        message: "unit tests failed",
      });
    try {
      findings.push(...checkCoverage(JSON.parse(readFileSync(SUMMARY, "utf8")) as CoverageSummary));
    } catch {
      return erroredResult(base, `vitest wrote no ${SUMMARY}`);
    }

    const cargo = exec("cargo", ["test", "--manifest-path", CARGO_MANIFEST, "--locked"]);
    if (cargo.code !== 0) {
      findings.push({
        file: "cargo test",
        line: null,
        rule: "test-failed",
        message: (cargo.stdout + cargo.stderr).trim().slice(-400),
      });
    }
    return passedOrFailed(
      base,
      findings,
      `vitest + cargo test, coverage floor ${policy.coverage.lines}%`,
    );
  },
};
