import { existsSync } from "node:fs";
import { CARGO_MANIFEST, exec } from "../exec.ts";
import { baseOf, type GateDef } from "../gate.ts";
import { passedOrFailed, type GateFinding } from "../result.ts";

const LOCKFILES = ["pnpm-lock.yaml", "src-tauri/Cargo.lock"];

const finding = (file: string, rule: string, message: string): GateFinding => ({
  file,
  line: null,
  rule,
  message,
});

export const lockfile: GateDef = {
  id: "lockfile",
  title: "Lockfile Integrity",
  command: "pnpm install --frozen-lockfile --lockfile-only && cargo metadata --locked",
  quick: true,
  cacheable: true,
  run() {
    const base = baseOf(lockfile);
    const findings: GateFinding[] = LOCKFILES.filter((file) => !existsSync(file)).map((file) =>
      finding(file, "lockfile-missing", "lockfile is not committed"),
    );

    const pnpm = exec("pnpm", [
      "install",
      "--frozen-lockfile",
      "--lockfile-only",
      "--ignore-scripts",
    ]);
    if (pnpm.code !== 0) {
      findings.push(finding("pnpm-lock.yaml", "pnpm-out-of-date", "does not match package.json"));
    }
    const cargo = exec("cargo", [
      "metadata",
      "--locked",
      "--format-version",
      "1",
      "--no-deps",
      "--manifest-path",
      CARGO_MANIFEST,
    ]);
    if (cargo.code !== 0) {
      findings.push(
        finding("src-tauri/Cargo.lock", "cargo-out-of-date", "does not match Cargo.toml"),
      );
    }
    return passedOrFailed(base, findings, `${findings.length} divergences`);
  },
};
