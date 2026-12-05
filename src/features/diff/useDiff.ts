import { useEffect, useState } from "react";
import {
  diffChangedFiles,
  diffFile,
  diffFingerprint,
  type ChangedFile,
  type FileDiff,
} from "@/lib/diff";

/** How often the worktree is asked whether anything changed. The fingerprint is cheap. */
export const POLL_MS = 2000;

/** Uncommitted changes of a worktree, refreshed whenever its fingerprint moves. */
export function useChangedFiles(worktree: string): { files: ChangedFile[]; failed: boolean } {
  const [state, setState] = useState<{ files: ChangedFile[]; failed: boolean }>({
    files: [],
    failed: false,
  });

  useEffect(() => {
    let current = true;
    let last: string | null = null;
    async function poll() {
      try {
        const fingerprint = await diffFingerprint(worktree);
        if (fingerprint === last) return;
        const files = await diffChangedFiles(worktree);
        if (!current) return;
        last = fingerprint;
        setState({ files, failed: false });
      } catch {
        if (current) setState((s) => ({ ...s, failed: true }));
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [worktree]);

  return state;
}

/** The unified diff of one file, fetched again when `files` (the change list) is a new snapshot. */
export function useFileDiff(
  worktree: string,
  file: ChangedFile | null,
  files: ChangedFile[],
): FileDiff | null {
  const [result, setResult] = useState<{ key: string; diff: FileDiff } | null>(null);
  const key = file ? `${worktree}|${file.path}` : "";

  useEffect(() => {
    if (!file) return;
    let current = true;
    diffFile(worktree, file.path, file.oldPath ?? undefined)
      .then((diff) => current && setResult({ key, diff }))
      .catch(() => current && setResult(null));
    return () => {
      current = false;
    };
  }, [worktree, file, files, key]);

  return result?.key === key ? result.diff : null;
}
