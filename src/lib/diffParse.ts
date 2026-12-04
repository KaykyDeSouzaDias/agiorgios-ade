type DiffLineKind = "context" | "add" | "remove";

interface DiffLine {
  kind: DiffLineKind;
  /** Line text without the leading marker. */
  text: string;
  /** Line number in the old file; null for added lines. */
  oldLine: number | null;
  /** Line number in the new file; null for removed lines. */
  newLine: number | null;
  /** Followed by "\ No newline at end of file". */
  noNewline: boolean;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffLine[];
}

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

const MARKERS: Record<string, DiffLineKind> = { " ": "context", "+": "add", "-": "remove" };

/** Running line numbers of the next body line, on each side. */
interface Cursor {
  oldLine: number;
  newLine: number;
}

function openHunk(header: string, m: RegExpExecArray): DiffHunk {
  return {
    header,
    oldStart: Number(m[1]),
    oldCount: m[2] === undefined ? 1 : Number(m[2]),
    newStart: Number(m[3]),
    newCount: m[4] === undefined ? 1 : Number(m[4]),
    lines: [],
  };
}

function addLine(hunk: DiffHunk, cursor: Cursor, line: string): void {
  if (line.startsWith("\\")) {
    const last = hunk.lines.at(-1);
    if (last) last.noNewline = true;
    return;
  }
  const kind = MARKERS[line.charAt(0)];
  if (!kind) return;
  const hasOld = kind !== "add";
  const hasNew = kind !== "remove";
  hunk.lines.push({
    kind,
    text: line.slice(1),
    oldLine: hasOld ? cursor.oldLine : null,
    newLine: hasNew ? cursor.newLine : null,
    noNewline: false,
  });
  if (hasOld) cursor.oldLine += 1;
  if (hasNew) cursor.newLine += 1;
}

/** Parses the unified diff of one file (as returned by `git diff`) into hunks. Header lines are skipped. */
export function parseUnifiedDiff(diff: string): DiffHunk[] {
  const hunks: DiffHunk[] = [];
  const cursor: Cursor = { oldLine: 0, newLine: 0 };

  for (const raw of diff.split("\n")) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const m = HUNK.exec(line);
    if (m) {
      const hunk = openHunk(line, m);
      cursor.oldLine = hunk.oldStart;
      cursor.newLine = hunk.newStart;
      hunks.push(hunk);
    } else {
      const current = hunks.at(-1);
      if (current) addLine(current, cursor, line);
    }
  }
  return hunks;
}
