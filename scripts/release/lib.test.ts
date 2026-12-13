import { describe, expect, it } from "vitest";
import {
  checksumLine,
  latestJson,
  installerName,
  parseCargoVersion,
  tagMatches,
  versionMismatches,
} from "./lib.ts";

const manifest = `[package]
name = "agiorgios"
version = "0.1.0"

[dependencies]
serde = { version = "1" }
`;

describe("parseCargoVersion", () => {
  it("reads the package version, not a dependency's", () => {
    expect(parseCargoVersion(manifest)).toBe("0.1.0");
  });

  it("fails when the package table has no version", () => {
    expect(() => parseCargoVersion('[package]\nname = "x"\n\n[dependencies]\na = "1"\n')).toThrow(
      /no version/,
    );
  });
});

describe("versionMismatches", () => {
  it("is empty when the three files agree", () => {
    expect(versionMismatches({ package: "0.1.0", cargo: "0.1.0", tauri: "0.1.0" })).toEqual([]);
  });

  it("names every file that differs from package.json", () => {
    const found = versionMismatches({ package: "0.2.0", cargo: "0.1.0", tauri: "0.2.0" });
    expect(found).toEqual(["cargo is 0.1.0, package.json is 0.2.0"]);
  });
});

describe("tagMatches", () => {
  it("accepts only v<version>", () => {
    expect(tagMatches("v0.1.0", "0.1.0")).toBe(true);
    expect(tagMatches("0.1.0", "0.1.0")).toBe(false);
    expect(tagMatches("v0.1.1", "0.1.0")).toBe(false);
  });
});

describe("installerName", () => {
  it("follows the NSIS naming", () => {
    expect(installerName("Agiorgios", "0.1.0")).toBe("Agiorgios_0.1.0_x64-setup.exe");
  });
});

describe("checksumLine", () => {
  it("writes a sha256sum line", () => {
    expect(checksumLine("a.exe", new TextEncoder().encode("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  a.exe",
    );
  });
});

describe("latestJson", () => {
  it("points the Windows entry at the release asset and carries the signature", () => {
    const manifest: unknown = JSON.parse(
      latestJson({
        version: "0.1.0",
        repository: "owner/repo",
        installer: "Agiorgios_0.1.0_x64-setup.exe",
        signature: "SIG\n",
        pubDate: new Date("2026-12-13T12:00:00Z"),
      }),
    );
    expect(manifest).toEqual({
      version: "0.1.0",
      notes: "",
      pub_date: "2026-12-13T12:00:00.000Z",
      platforms: {
        "windows-x86_64": {
          signature: "SIG",
          url: "https://github.com/owner/repo/releases/download/v0.1.0/Agiorgios_0.1.0_x64-setup.exe",
        },
      },
    });
  });
});
