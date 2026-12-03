import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface PtySpawnOptions {
  /** Working directory. Defaults to the user's home directory on the Rust side. */
  cwd?: string;
  cols: number;
  rows: number;
}

interface PtyDataEvent {
  id: string;
  data: string;
}

/** Starts a real PTY (ConPTY on Windows) and returns its id. */
export function spawnPty(options: PtySpawnOptions): Promise<string> {
  return invoke<string>("pty_spawn", { ...options });
}

export function writePty(id: string, data: string): Promise<void> {
  return invoke("pty_write", { id, data });
}

export function resizePty(id: string, cols: number, rows: number): Promise<void> {
  return invoke("pty_resize", { id, cols, rows });
}

export function killPty(id: string): Promise<void> {
  return invoke("pty_kill", { id });
}

/** Subscribes to output of one PTY. */
export function onPtyData(id: string, handler: (data: string) => void): Promise<UnlistenFn> {
  return listen<PtyDataEvent>("pty-data", (event) => {
    if (event.payload.id === id) handler(event.payload.data);
  });
}
