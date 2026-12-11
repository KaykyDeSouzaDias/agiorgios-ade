import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { killPty, onPtyData, resizePty, spawnPty, writePty } from "@/lib/pty";
import { terminalTheme } from "@/lib/terminalTheme";

/** What a terminal needs to start. */
export interface PaneSpec {
  id: string;
  cwd: string;
  /** Typed into the shell once it is up (for example `claude --resume <id>`). */
  startup?: string;
}

interface Entry {
  term: Terminal;
  fit: FitAddon;
  /** Holds the xterm element, so the terminal survives being moved between pages. */
  container: HTMLDivElement;
  ptyId: string | null;
  closed: boolean;
  unlisten: (() => void) | null;
}

/**
 * Terminals outlive the page that shows them: a session's panes keep running while the user looks
 * at another session or a workspace page. Only closing a pane kills its PTY.
 */
const entries = new Map<string, Entry>();

async function start(entry: Entry, spec: PaneSpec): Promise<void> {
  const { term } = entry;
  const { cols, rows } = term;
  const id = await spawnPty({ cwd: spec.cwd, cols, rows });
  if (entry.closed) {
    void killPty(id);
    return;
  }
  entry.ptyId = id;
  entry.unlisten = await onPtyData(id, (data) => term.write(data));
  term.onData((data) => void writePty(id, data));
  term.onResize((size) => void resizePty(id, size.cols, size.rows));
  // The pane is usually fitted while the PTY is still starting, and that resize has nobody to hear
  // it: the shell would stay at the size it was born with (a broken TUI) until the next resize.
  if (term.cols !== cols || term.rows !== rows) void resizePty(id, term.cols, term.rows);
  if (spec.startup) void writePty(id, `${spec.startup}\r`);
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
  const container = document.createElement("div");
  container.className = "h-full w-full";
  term.open(container);
  const entry: Entry = { term, fit, container, ptyId: null, closed: false, unlisten: null };
  entries.set(spec.id, entry);
  void start(entry, spec);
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
  return () => {
    observer.disconnect();
    if (entry.container.parentElement === host) entry.container.remove();
  };
}

/** Kills the PTY and drops the terminal. */
export function closePane(id: string): void {
  const entry = entries.get(id);
  if (!entry) return;
  // The cell size changes once the mono font loads, so what was fitted before it is off.
  let attached = true;
  const fonts = (document as Partial<Document>).fonts; // missing in jsdom
  void fonts?.ready.then(() => attached && refit());
  entries.delete(id);
    attached = false;
  entry.closed = true;
  entry.unlisten?.();
  if (entry.ptyId) void killPty(entry.ptyId);
  entry.term.dispose();
}
