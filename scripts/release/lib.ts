import { createHash } from "node:crypto";

export interface Versions {
  package: string;
  cargo: string;
  tauri: string;
}

/** Reads `version = "x"` from the `[package]` table of a Cargo manifest. */
export function parseCargoVersion(manifest: string): string {
  const table = /\[package\]([\s\S]*?)(?:\n\[|$)/.exec(manifest)?.[1] ?? "";
  const version = /^version\s*=\s*"([^"]+)"/m.exec(table)?.[1];
  if (!version) throw new Error("no version found in the [package] table of Cargo.toml");
  return version;
}

/** Returns one message per file whose version differs from `package.json`; empty when in sync. */
export function versionMismatches(versions: Versions): string[] {
  const expected = versions.package;
  return (["cargo", "tauri"] as const)
    .filter((file) => versions[file] !== expected)
    .map((file) => `${file} is ${versions[file]}, package.json is ${expected}`);
}

/** A tag such as `v0.1.0` must name the version being built. */
export function tagMatches(tag: string, version: string): boolean {
  return tag === `v${version}`;
}

/** NSIS names the installer `<productName>_<version>_<arch>-setup.exe`. */
export function installerName(productName: string, version: string, arch = "x64"): string {
  return `${productName}_${version}_${arch}-setup.exe`;
}

/** One line of a `sha256sum`-compatible file (hash, two spaces, name). */
export function checksumLine(name: string, content: Uint8Array): string {
  return `${createHash("sha256").update(content).digest("hex")}  ${name}`;
}

export interface LatestJsonInput {
  version: string;
  repository: string;
  installer: string;
  /** Contents of the `.sig` file Tauri writes next to the installer. */
  signature: string;
  pubDate: Date;
  notes?: string;
}

/** The manifest the updater reads (`latest.json`): one Windows entry that points at the release asset. */
export function latestJson(input: LatestJsonInput): string {
  const url = `https://github.com/${input.repository}/releases/download/v${input.version}/${input.installer}`;
  const manifest = {
    version: input.version,
    notes: input.notes ?? "",
    pub_date: input.pubDate.toISOString(),
    platforms: { "windows-x86_64": { signature: input.signature.trim(), url } },
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
