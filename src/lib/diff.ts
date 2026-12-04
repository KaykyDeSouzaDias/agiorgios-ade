import { invoke } from "@tauri-apps/api/core";

type FileStatus = "modified" | "added" | "deleted" | "renamed" | "untracked" | "conflicted";

export interface ChangedFile {
  path: string;
  oldPath: string | null;
  status: FileStatus;
  additions: number;
  deletions: number;
  binary: boolean;
}

export interface FileDiff {
  path: string;
  diff: string;
  binary: boolean;
  /** The diff was cut at the size cap; show a notice instead of pretending it is complete. */
  truncated: boolean;
}

type DiffErrorKind = "notARepo" | "invalidPath" | "git";

/** Error shape serialized by the Rust side. */
export interface DiffError {
  kind: DiffErrorKind;
  message: string;
}

export function isDiffError(value: unknown): value is DiffError {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.kind === "string" && typeof v.message === "string";
}

/** Uncommitted changes in a worktree (read-only). */
export function diffChangedFiles(worktree: string): Promise<ChangedFile[]> {
  return invoke<ChangedFile[]>("diff_changed_files", { worktree });
}

/** Unified diff of one file; pass `oldPath` for a renamed file. */
export function diffFile(worktree: string, path: string, oldPath?: string): Promise<FileDiff> {
  return invoke<FileDiff>("diff_file", { worktree, path, oldPath: oldPath ?? null });
}

/** Cheap token: refetch only when it differs from the previous poll. */
export function diffFingerprint(worktree: string): Promise<string> {
  return invoke<string>("diff_fingerprint", { worktree });
}
