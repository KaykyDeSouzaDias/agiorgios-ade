import { describe, expect, it } from "vitest";
import { parseUnifiedDiff } from "./diffParse";

const SAMPLE = [
  "diff --git a/a.txt b/a.txt",
  "index 1..2 100644",
  "--- a/a.txt",
  "+++ b/a.txt",
  "@@ -1,3 +1,3 @@ fn x",
  " one",
  "-two",
  "+TWO",
  " three",
  "@@ -10 +10,2 @@",
  "-old",
  "\\ No newline at end of file",
  "+new",
  "+more",
  "",
].join("\n");

describe("parseUnifiedDiff", () => {
  it("returns no hunks for empty or header-only input", () => {
    expect(parseUnifiedDiff("")).toEqual([]);
    expect(parseUnifiedDiff("Binary files a/x and b/x differ\n")).toEqual([]);
  });

  it("parses hunk ranges and numbers lines on both sides", () => {
    const [first] = parseUnifiedDiff(SAMPLE);
    expect(first).toMatchObject({ oldStart: 1, oldCount: 3, newStart: 1, newCount: 3 });
    expect(first?.lines.map((l) => [l.kind, l.text, l.oldLine, l.newLine])).toEqual([
      ["context", "one", 1, 1],
      ["remove", "two", 2, null],
      ["add", "TWO", null, 2],
      ["context", "three", 3, 3],
    ]);
  });

  it("defaults omitted counts to 1 and flags missing trailing newlines", () => {
    const hunks = parseUnifiedDiff(SAMPLE);
    expect(hunks).toHaveLength(2);
    expect(hunks[1]).toMatchObject({ oldStart: 10, oldCount: 1, newStart: 10, newCount: 2 });
    expect(hunks[1]?.lines[0]?.noNewline).toBe(true);
    expect(hunks[1]?.lines[1]?.noNewline).toBe(false);
  });

  it("handles CRLF diffs and new-file hunks", () => {
    const text = "@@ -0,0 +1,2 @@\r\n+a\r\n+b\r\n";
    const [h] = parseUnifiedDiff(text);
    expect(h?.lines.map((l) => l.text)).toEqual(["a", "b"]);
    expect(h?.lines[1]?.newLine).toBe(2);
  });

  it("keeps lines that merely look like headers inside a hunk", () => {
    const [h] = parseUnifiedDiff("@@ -1 +1 @@\n--- x\n+++ y\n");
    expect(h?.lines.map((l) => l.kind)).toEqual(["remove", "add"]);
  });
});
