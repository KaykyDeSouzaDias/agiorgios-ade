import { useEffect, useState } from "react";
import { gitBranches, type BranchList } from "@/lib/funnel";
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
