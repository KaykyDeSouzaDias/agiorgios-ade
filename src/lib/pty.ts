import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface PtySpawnOptions {
  /** Working directory. Defaults to the user's home directory on the Rust side. */
  cwd?: string;
  /** The terminal's pane id: with it the shell and Claude Code report their job status. */
  pane?: string;
  cols: number;
  rows: number;
}

interface PtyDataEvent {
  id: string;
  data: string;
}

type Handler = (data: string) => void;

const handlers = new Map<string, Handler>();
/** Output that arrived before its terminal subscribed (ConPTY asks for the cursor at spawn). */
const early = new Map<string, string[]>();
/** Terminals that were unsubscribed or killed: late output for them is dropped. */
const closed = new Set<string>();
let listening: Promise<UnlistenFn> | null = null;

/** One listener for every terminal, started before the first spawn so no output is lost. */
function ensureListening(): Promise<UnlistenFn> {
  listening ??= listen<PtyDataEvent>("pty-data", ({ payload }) => {
    if (closed.has(payload.id)) return;
    const handler = handlers.get(payload.id);
    if (handler) handler(payload.data);
    else early.set(payload.id, [...(early.get(payload.id) ?? []), payload.data]);
  });
  return listening;
}

function release(id: string): void {
  handlers.delete(id);
  early.delete(id);
  closed.add(id);
}

/** Starts a real PTY (ConPTY on Windows) and returns its id. */
export async function spawnPty(options: PtySpawnOptions): Promise<string> {
  await ensureListening();
  return invoke<string>("pty_spawn", { ...options });
}

export function writePty(id: string, data: string): Promise<void> {
  return invoke("pty_write", { id, data });
}

export function resizePty(id: string, cols: number, rows: number): Promise<void> {
  return invoke("pty_resize", { id, cols, rows });
}

export function killPty(id: string): Promise<void> {
  release(id);
  return invoke("pty_kill", { id });
}

/** Subscribes to output of one PTY; output received since the spawn is delivered first. */
export async function onPtyData(id: string, handler: Handler): Promise<UnlistenFn> {
  await ensureListening();
  const buffered = early.get(id) ?? [];
  early.delete(id);
  handlers.set(id, handler);
  buffered.forEach(handler);
  return () => release(id);
}
