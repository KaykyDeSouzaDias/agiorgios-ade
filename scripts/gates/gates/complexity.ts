import { exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { erroredResult, passedOrFailed } from "../result.ts";
import { parseEslint } from "./code-style.ts";

export const complexity: GateDef = {
  id: "complexity",
  title: "Code Complexity",
  command: "pnpm lint:complexity",
  quick: true,
  cacheable: true,
  run() {
    const base = baseOf(complexity);
    const run = exec("pnpm", [
      "exec",
      "eslint",
      "--config",
      "eslint.config.complexity.mjs",
      ".",
      "--max-warnings",
      "0",
      "--format",
      "json",
    ]);
    if (!run.stdout.trim())
      return erroredResult(base, `eslint produced no output: ${run.stderr.trim()}`);
    const findings = parseEslint(run.stdout);
    return passedOrFailed(
      base,
      findings,
      `${findings.length} functions over the cognitive-complexity limit`,
    );
  },
};
