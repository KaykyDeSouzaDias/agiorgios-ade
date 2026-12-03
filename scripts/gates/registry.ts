import type { GateDef } from "./gate.ts";
import { build } from "./gates/build.ts";
import { codeStyle } from "./gates/code-style.ts";
import { commitMessages } from "./gates/commit-messages.ts";
import { complexity } from "./gates/complexity.ts";
import { deadCode } from "./gates/dead-code.ts";
import { duplication } from "./gates/duplication.ts";
import { focusedTests } from "./gates/focused-tests.ts";
import { lockfile } from "./gates/lockfile.ts";
import { securityAudit } from "./gates/security-audit.ts";
import { testing } from "./gates/testing.ts";
import { typeSafety } from "./gates/type-safety.ts";

/** Report order. A new gate goes here and nowhere else. */
export const GATES: readonly GateDef[] = [
  typeSafety,
  codeStyle,
  lockfile,
  focusedTests,
  commitMessages,
  complexity,
  duplication,
  deadCode,
  securityAudit,
  build,
  testing,
];

/**
 * Checks that exist in other projects but do not run here. The report lists them so that absence
 * is never mistaken for approval. Secret scanning is covered by GitHub push protection (free on
 * public repositories); static analysis (Semgrep) is not set up yet.
 */
export const NOT_RUN_LOCALLY: readonly string[] = [
  "Secret Scanning (GitHub push protection)",
  "Static Analysis (Semgrep)",
];
