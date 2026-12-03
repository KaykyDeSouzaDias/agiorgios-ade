import { CARGO_MANIFEST, exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { passedOrFailed, type GateFinding } from "../result.ts";

/** Any `warning:` line from rustc, or a `(!)` warning from Vite, fails the build gate. */
export function parseBuildWarnings(tool: string, output: string): GateFinding[] {
  const findings: GateFinding[] = [];
  for (const line of output.split(/\r?\n/)) {
    const warning = /^\s*warning: (?!`.*` \(.*\) generated \d+ warning)(.+)$/.exec(line);
    const vite = /\(!\) (.+)$/.exec(line);
    const message = warning?.[1] ?? vite?.[1];
    if (message) findings.push({ file: tool, line: null, rule: `${tool}-warning`, message });
  }
  return findings;
}

export const build: GateDef = {
  id: "build",
  title: "Build",
  command: "pnpm build && cargo check",
  quick: false,
  cacheable: true,
  run() {
    const base = baseOf(build);
    const findings: GateFinding[] = [];

    const web = exec("pnpm", ["build"]);
    findings.push(...parseBuildWarnings("vite", web.stdout + web.stderr));
    if (web.code !== 0) {
      findings.push({
        file: "vite",
        line: null,
        rule: "build-error",
        message: (web.stdout + web.stderr).trim().slice(-400),
      });
    }

    const rust = exec("cargo", [
      "check",
      "--manifest-path",
      CARGO_MANIFEST,
      "--all-targets",
      "--locked",
    ]);
    findings.push(...parseBuildWarnings("cargo", rust.stdout + rust.stderr));
    if (rust.code !== 0) {
      findings.push({
        file: "cargo",
        line: null,
        rule: "build-error",
        message: rust.stderr.trim().slice(-400),
      });
    }
    return passedOrFailed(base, findings, `${findings.length} build errors or warnings`);
  },
};
