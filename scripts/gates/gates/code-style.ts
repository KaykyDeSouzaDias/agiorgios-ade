import { CARGO_MANIFEST, exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { erroredResult, passedOrFailed, type GateFinding } from "../result.ts";

/** `prettier --check` prints `[warn] <path>` for each unformatted file. */
export function parsePrettier(output: string): GateFinding[] {
  const findings: GateFinding[] = [];
  for (const line of output.split(/\r?\n/)) {
    const match = /^\[warn\] (.+)$/.exec(line);
    if (match && !match[1]?.startsWith("Code style issues")) {
      findings.push({
        file: match[1] ?? "",
        line: null,
        rule: "prettier",
        message: "not formatted",
      });
    }
  }
  return findings;
}

interface EslintFile {
  filePath: string;
  messages: { line?: number; ruleId: string | null; message: string }[];
}

/** Every ESLint message counts: warnings fail too (`--max-warnings 0`). */
export function parseEslint(json: string): GateFinding[] {
  const files = JSON.parse(json) as EslintFile[];
  return files.flatMap((file) =>
    file.messages.map((m) => ({
      file: file.filePath,
      line: m.line ?? null,
      rule: m.ruleId ?? "eslint",
      message: m.message,
    })),
  );
}

/** `cargo fmt --check` prints `Diff in <path>:<line>:` for each difference. */
export function parseCargoFmt(output: string): GateFinding[] {
  const findings: GateFinding[] = [];
  for (const line of output.split(/\r?\n/)) {
    const match = /^Diff in (.+?):(\d+)/.exec(line);
    if (match) {
      findings.push({
        file: match[1] ?? "",
        line: Number(match[2]),
        rule: "rustfmt",
        message: "not formatted",
      });
    }
  }
  return findings;
}

interface ClippyLine {
  reason?: string;
  message?: {
    level: string;
    message: string;
    code: { code: string } | null;
    spans: { file_name: string; line_start: number; is_primary: boolean }[];
  };
}

/** Parses `cargo clippy --message-format json`; warnings count because of `-D warnings`. */
export function parseClippy(output: string): GateFinding[] {
  const findings: GateFinding[] = [];
  for (const line of output.split(/\r?\n/)) {
    if (!line.startsWith("{")) continue;
    const parsed = JSON.parse(line) as ClippyLine;
    const m = parsed.message;
    if (parsed.reason !== "compiler-message" || !m || !["error", "warning"].includes(m.level))
      continue;
    const span = m.spans.find((s) => s.is_primary);
    findings.push({
      file: span?.file_name ?? "(no file)",
      line: span?.line_start ?? null,
      rule: m.code?.code ?? "clippy",
      message: m.message,
    });
  }
  return findings;
}

export const codeStyle: GateDef = {
  id: "code-style",
  title: "Code Style",
  command: "pnpm format:check && pnpm lint && cargo fmt --check && cargo clippy",
  quick: true,
  cacheable: true,
  run() {
    const base = baseOf(codeStyle);
    const prettier = exec("pnpm", ["exec", "prettier", "--check", "."]);
    const eslint = exec("pnpm", ["exec", "eslint", ".", "--max-warnings", "0", "--format", "json"]);
    const fmt = exec("cargo", ["fmt", "--manifest-path", CARGO_MANIFEST, "--", "--check"]);
    const clippy = exec("cargo", [
      "clippy",
      "--manifest-path",
      CARGO_MANIFEST,
      "--all-targets",
      "--locked",
      "--message-format",
      "json",
      "--",
      "-D",
      "warnings",
    ]);

    const failures: [string, number | null, number][] = [];
    const findings: GateFinding[] = [];
    const add = (tool: string, code: number | null, found: GateFinding[]) => {
      failures.push([tool, code, found.length]);
      findings.push(...found);
    };
    add("prettier", prettier.code, parsePrettier(prettier.stdout + prettier.stderr));
    add("eslint", eslint.code, eslint.stdout.trim() ? parseEslint(eslint.stdout) : []);
    add("rustfmt", fmt.code, parseCargoFmt(fmt.stdout + fmt.stderr));
    add("clippy", clippy.code, parseClippy(clippy.stdout));

    const broken = failures.find(([, code, count]) => code !== 0 && count === 0);
    if (broken)
      return erroredResult(
        base,
        `${broken[0]} exited with ${broken[1]} and reported nothing parseable`,
      );
    return passedOrFailed(
      base,
      findings,
      `prettier, eslint, rustfmt and clippy: ${findings.length} findings`,
    );
  },
};
