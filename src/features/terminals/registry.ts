import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { killPty, onPtyData, resizePty, spawnPty, writePty } from "@/lib/pty";
import { terminalTheme } from "@/lib/terminalTheme";
import { useJobsStore } from "./jobStatus.store";

/** What a terminal needs to start. */
export interface PaneSpec {
  id: string;
  cwd: string;
  /** Typed into the shell once it is up (for example `claude --resume <id>`). */
  startup?: string;
  /** Called with the id of a Claude Code conversation seen in the output (`--resume <id>` or `--session-id <id>`). */
  onConversation?: (id: string) => void;
}

const CONVERSATION =
  /--(?:resume|session-id)[ \t]+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;

/** Finds conversation ids in a chunk of terminal output, joined to the tail kept from the previous one. */
export function findConversations(text: string): string[] {
  return [...text.matchAll(CONVERSATION)].map((m) => (m[1] ?? "").toLowerCase());
}

/**
 * Follows what the user types, and says when a line that starts Claude Code was submitted. Claude does
 * not print its conversation id, so for a terminal where it was typed by hand the id is found later
 * from the transcripts, from this moment on.
 */
export function claudeTyping(): (data: string) => boolean {
  let line = "";
  return (data) => {
    let submitted = false;
    for (const char of data) {
      if (char === "\r" || char === "\n") {
        submitted ||= /^\s*claude(\s|$)/.test(line);
        line = "";
      } else if (char === "\x7f" || char === "\b") line = line.slice(0, -1);
      else if (char === "\x1b")
        return submitted; // an arrow key or another escape sequence
      else line += char;
    }
    return submitted;
  };
}

/** Enough of the previous chunk to catch an id that arrives split in two (flag + space + 36 chars). */
const TAIL = 60;

interface Entry {
  term: Terminal;
  fit: FitAddon;
  /** Holds the xterm element, so the terminal survives being moved between pages. */
  container: HTMLDivElement;
  ptyId: string | null;
  closed: boolean;
  /** Settles once the PTY exists (or failed to), so a close can wait for it. */
  starting: Promise<void>;
  unlisten: (() => void) | null;
  /** When the user first typed `claude` here (Unix ms). */
  claudeAt?: number;
}

/**
 * Terminals outlive the page that shows them: a session's panes keep running while the user looks
 * at another session or a workspace page. Only closing a pane kills its PTY.
 */
const entries = new Map<string, Entry>();

async function start(entry: Entry, spec: PaneSpec): Promise<void> {
  const { term } = entry;
  const { cols, rows } = term;
  const id = await spawnPty({ cwd: spec.cwd, pane: spec.id, cols, rows });
  if (entry.closed) {
    await killPty(id);
    return;
  }
  entry.ptyId = id;
  let tail = "";
  entry.unlisten = await onPtyData(id, (data) => {
    term.write(data);
    if (!spec.onConversation) return;
    const text = tail + data;
    tail = text.slice(-TAIL);
    findConversations(text).forEach(spec.onConversation);
  });
  const typed = claudeTyping();
  term.onData((data) => {
    if (typed(data)) entry.claudeAt ??= Date.now();
    useJobsStore.getState().input(spec.id, data);
    void writePty(id, data);
  });
  term.onResize((size) => void resizePty(id, size.cols, size.rows));
  // The pane is usually fitted while the PTY is still starting, and that resize has nobody to hear
  // it: the shell would stay at the size it was born with (a broken TUI) until the next resize.
  if (term.cols !== cols || term.rows !== rows) void resizePty(id, term.cols, term.rows);
  if (spec.startup) void writePty(id, `${spec.startup}\r`);
}

/** The escape sequence of the PowerShell integration (`src-tauri/src/jobs/shell.ps1`). */
const JOB_OSC = 6973;

/** `start;<command, percent-encoded>` or `done;<exit code>`. */
function reportCommand(paneId: string, data: string): void {
  const [what, value = ""] = data.split(";");
  const jobs = useJobsStore.getState();
  if (what === "done") jobs.commandEnd(paneId, Number(value) || 0);
  if (what !== "start") return;
  try {
    jobs.commandStart(paneId, decodeURIComponent(value));
  } catch {
    // Cut in the middle of an encoded character: the command is still running.
    jobs.commandStart(paneId, value);
  }
}

/** Creates the terminal and its PTY once; calling it again for the same id does nothing. */
export function openPane(spec: PaneSpec): void {
  if (entries.has(spec.id)) return;
  const term = new Terminal({
    fontFamily: '"JetBrains Mono", Consolas, monospace',
    fontSize: 13,
    cursorBlink: true,
    theme: terminalTheme,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.parser.registerOscHandler(JOB_OSC, (data) => {
    reportCommand(spec.id, data);
    return true;
  });
  const container = document.createElement("div");
  container.className = "h-full w-full";
  term.open(container);
  const entry: Entry = {
    term,
    fit,
    container,
    ptyId: null,
    closed: false,
    starting: Promise.resolve(),
    unlisten: null,
  };
  entries.set(spec.id, entry);
  entry.starting = start(entry, spec).catch(() => undefined);
}

/** When the user typed `claude` in this terminal, if they did (Unix ms). */
export function claudeTypedAt(id: string): number | undefined {
  return entries.get(id)?.claudeAt;
}

/** Shows the pane inside `host` and keeps it fitted; returns the cleanup that detaches it. */
export function attachPane(id: string, host: HTMLElement): () => void {
  const entry = entries.get(id);
  if (!entry) return () => undefined;
  host.append(entry.container);
  const refit = () => {
    if (host.clientWidth > 0 && host.clientHeight > 0) entry.fit.fit();
  };
  refit();
  const observer = new ResizeObserver(refit);
  observer.observe(host);
  // The cell size changes once the mono font loads, so what was fitted before it is off.
  let attached = true;
  const fonts = (document as Partial<Document>).fonts; // missing in jsdom
  void fonts?.ready.then(() => attached && refit());
  return () => {
    attached = false;
    observer.disconnect();
    if (entry.container.parentElement === host) entry.container.remove();
  };
}

/**
 * Drops the terminal and kills its PTY. The promise settles once the process tree is dead, which
 * callers about to delete the folder must wait for (a PTY still starting is killed by `start`).
 */
export async function closePane(id: string): Promise<void> {
  const entry = entries.get(id);
  if (!entry) return;
  entries.delete(id);
  entry.closed = true;
  useJobsStore.getState().drop(id);
  entry.unlisten?.();
  entry.term.dispose();
  if (entry.ptyId) await killPty(entry.ptyId).catch(() => undefined);
  else await entry.starting;
}
