import { useEffect, useState } from "react";
import { conversationGitState, type FolderGit } from "@/lib/conversationGit";

/**
 * Whether the conversation's folder is a git repository now. Asked when the conversation opens and
 * whenever the window regains focus (the user may have run `git init` in a terminal or elsewhere),
 * never in the background. A failed read counts as "not a repository".
 */
export function useFolderGit(conversationId: string): FolderGit | null {
  const [found, setFound] = useState<{ id: string; state: FolderGit } | null>(null);

  useEffect(() => {
    let current = true;
    const ask = () => {
      void conversationGitState(conversationId)
        .catch((): FolderGit => ({ kind: "none" }))
        .then((state) => current && setFound({ id: conversationId, state }));
    };
    ask();
    window.addEventListener("focus", ask);
    return () => {
      current = false;
      window.removeEventListener("focus", ask);
    };
  }, [conversationId]);

  return found?.id === conversationId ? found.state : null;
}
