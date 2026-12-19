import { GitBranch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { t } from "@/lib/i18n";
import type { FolderGit } from "@/lib/conversationGit";

type Repo = Extract<FolderGit, { kind: "repo" }>;

function detail(repo: Repo): string {
  if (!repo.hasCommits) return t("conversations.git.noCommits");
  return repo.dirty ? t("conversations.git.dirty") : t("conversations.git.clean");
}

/**
 * The folder of a conversation turned into a git repository: suggests working in a session instead
 * (a branch and a worktree). It only suggests: the move starts when the user asks for it (ADR 0017).
 */
export function GitBanner({
  repo,
  onConvert,
  onDismiss,
}: {
  repo: Repo;
  onConvert: () => void;
  onDismiss: () => void;
}) {
  return (
    <Card as="section" aria-label={t("conversations.git.title")} className="mx-2 mt-1 p-1.5">
      <div className="flex items-start gap-1.5">
        <GitBranch aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-signal" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-nav">{t("conversations.git.title")}</p>
          <p className="text-caption text-fog">
            {t("conversations.git.body", { root: repo.root })} {detail(repo)}
          </p>
          <p className="text-caption text-fog">{t("conversations.git.hint")}</p>
        </div>
        <Button variant="secondary" onClick={onDismiss}>
          {t("conversations.git.dismiss")}
        </Button>
        <Button onClick={onConvert}>{t("conversations.git.convert")}</Button>
      </div>
    </Card>
  );
}
