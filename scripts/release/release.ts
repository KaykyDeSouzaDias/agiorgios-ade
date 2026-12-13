/**
 * Builds the signed Windows installer for a release and writes its checksum file and updater manifest.
 *
 *   pnpm release            # build the version in package.json
 *   pnpm release v0.1.0     # also assert that the tag names that version
 *
 * The updater signing key comes from the environment (TAURI_SIGNING_PRIVATE_KEY, or the key's path in
 * TAURI_SIGNING_PRIVATE_KEY_PATH, plus TAURI_SIGNING_PRIVATE_KEY_PASSWORD): it never lives in the repo.
 * The script publishes nothing; the release workflow (or you, by hand) uploads what it writes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { execInherit } from "../gates/exec.ts";
import {
  checksumLine,
  installerName,
  latestJson,
  parseCargoVersion,
  tagMatches,
  versionMismatches,
} from "./lib.ts";

const TAURI_CONF = "src-tauri/tauri.conf.json";
const BUNDLE_DIR = "src-tauri/target/release/bundle/nsis";
const REPOSITORY = "KaykyDeSouzaDias/agiorgios-ade";

interface JsonManifest {
  version: string;
  productName?: string;
  plugins?: { updater?: { pubkey?: string } };
}

function readJson(file: string): JsonManifest {
  return JSON.parse(readFileSync(file, "utf8")) as JsonManifest;
}

function fail(message: string): never {
  console.error(`release: ${message}`);
  process.exit(1);
}

const pkg = readJson("package.json");
const tauri = readJson(TAURI_CONF);
const cargo = parseCargoVersion(readFileSync("src-tauri/Cargo.toml", "utf8"));

const mismatches = versionMismatches({ package: pkg.version, cargo, tauri: tauri.version });
if (mismatches.length > 0) fail(`versions are out of sync: ${mismatches.join("; ")}`);

const tag = process.argv[2];
if (tag && !tagMatches(tag, pkg.version)) fail(`tag ${tag} does not match version ${pkg.version}`);

if (!tauri.plugins?.updater?.pubkey || tauri.plugins.updater.pubkey.startsWith("REPLACE")) {
  fail("set the updater public key in src-tauri/tauri.conf.json (plugins.updater.pubkey)");
}

if (!process.env.TAURI_SIGNING_PRIVATE_KEY && !process.env.TAURI_SIGNING_PRIVATE_KEY_PATH) {
  fail(
    "set TAURI_SIGNING_PRIVATE_KEY (or TAURI_SIGNING_PRIVATE_KEY_PATH): the updater needs a signature",
  );
}

if (execInherit("pnpm", ["tauri", "build"]) !== 0) fail("tauri build failed");

const name = installerName(tauri.productName ?? "Agiorgios", pkg.version);
const installer = path.join(BUNDLE_DIR, name);
let bytes: Buffer;
let signature: string;
try {
  bytes = readFileSync(installer);
  signature = readFileSync(`${installer}.sig`, "utf8");
} catch {
  fail(`expected installer or its .sig not found: ${installer}`);
}

const sums = path.join(BUNDLE_DIR, "SHA256SUMS.txt");
const manifest = path.join(BUNDLE_DIR, "latest.json");
writeFileSync(sums, `${checksumLine(name, bytes)}\n`);
writeFileSync(
  manifest,
  latestJson({
    version: pkg.version,
    repository: REPOSITORY,
    installer: name,
    signature,
    pubDate: new Date(),
  }),
);

console.log(`\nInstaller: ${installer}\nChecksums: ${sums}\nUpdater:   ${manifest}`);
