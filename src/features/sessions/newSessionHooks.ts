import { useEffect, useState } from "react";
import { gitBranches, repoIgnoredFiles, type BranchList } from "@/lib/funnel";
import { previewWorktree } from "@/lib/store";

/** Local branches of the chosen repo; `failed` when the folder is not a readable git repo. */
export function useBranches(repo: string): { list: BranchList | null; failed: boolean } {
  const [state, setState] = useState<{ repo: string; list: BranchList | null }>({
    repo: "",
    list: null,
  });

  useEffect(() => {
    if (repo === "") return;
    let current = true;
    gitBranches(repo)
      .then((list) => current && setState({ repo, list }))
      .catch(() => current && setState({ repo, list: null }));
    return () => {
      current = false;
    };
  }, [repo]);

  const settled = state.repo === repo;
  return { list: settled ? state.list : null, failed: settled && repo !== "" && !state.list };
}

/** Folders (`node_modules/`, ...) start unmarked: they are large and usually reinstalled. */
const copiedByDefault = (path: string) => !path.endsWith("/");

export interface IgnoredChoice {
  /** Null while loading. */
  files: string[] | null;
  failed: boolean;
  selected: string[];
  toggle: (path: string) => void;
}

/**
 * The repo's git-ignored files and which of them the user wants in the new worktree.
 * `previous` brings back the choice of a creation being sent again, for that repo only.
 */
export function useIgnoredChoice(
  repo: string,
  previous?: { repo: string; copyIgnored: string[] },
): IgnoredChoice {
  const [state, setState] = useState<{ repo: string; files: string[] | null }>({
    repo: "",
    files: null,
  });
  /** Paths the user flipped away from their default, for the current repo. */
  const [flipped, setFlipped] = useState<{ repo: string; paths: string[] }>({
    repo: "",
    paths: [],
  });

  useEffect(() => {
    if (repo === "") return;
    let current = true;
    repoIgnoredFiles(repo)
      .then((files) => current && setState({ repo, files }))
      .catch(() => current && setState({ repo, files: null }));
    return () => {
      current = false;
    };
  }, [repo]);

  const settled = state.repo === repo;
  const files = repo === "" ? [] : settled ? state.files : null;
  const paths = flipped.repo === repo ? flipped.paths : [];
  const initially = (path: string) =>
    previous?.repo === repo ? previous.copyIgnored.includes(path) : copiedByDefault(path);
  const selected = (files ?? []).filter((p) => initially(p) !== paths.includes(p));

  function toggle(path: string) {
    const next = paths.includes(path) ? paths.filter((p) => p !== path) : [...paths, path];
    setFlipped({ repo, paths: next });
  }

  return { files, failed: settled && repo !== "" && state.files === null, selected, toggle };
}

/** Where the worktree will be created, or null while the branch name is empty. */
export function useWorktreePreview(
  workspaceId: string,
  repo: string,
  branch: string,
): string | null {
  const [preview, setPreview] = useState<{ key: string; path: string } | null>(null);
  const key = `${workspaceId}|${repo}|${branch}`;

  useEffect(() => {
    if (repo === "" || branch === "") return;
    let current = true;
    previewWorktree(workspaceId, repo, branch)
      .then((path) => current && setPreview({ key, path }))
      .catch(() => current && setPreview(null));
    return () => {
      current = false;
    };
  }, [workspaceId, repo, branch, key]);

  return preview?.key === key ? preview.path : null;
}
