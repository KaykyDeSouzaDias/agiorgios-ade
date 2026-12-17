import { Check } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, UnderlineTabsList, UnderlineTabsTrigger } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { Tag } from "@/components/ui/tag";
import { DiffPanel } from "@/features/diff/DiffPanel";
import { useModalStore } from "@/features/shell/modal.store";
import { PageHeader } from "@/features/shell/PageHeader";
import { paneTitle } from "@/features/terminals/paneTitle";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { openInVscode, type EditorError } from "@/lib/system";
import { cn } from "@/lib/utils";
import { NewTerminalMenu } from "./NewTerminalMenu";
import { SavedSession } from "./SavedSession";
import { useSessionTerminals, useWorktree } from "./useSessionTerminals";

// The docking library is large and only a session screen needs it: it loads as its own chunk.
const PaneDock = lazy(() =>
  import("@/features/terminals/PaneDock").then((m) => ({ default: m.PaneDock })),
);

function editorMessage(error: unknown): string {
  const code: EditorError = error === "worktree-missing" ? error : "vscode-not-found";
  return t(`sessions.page.editor.${code}`);
}

function repoName(repo: string): string {
  return repo.split(/[\\/]/).filter(Boolean).pop() ?? repo;
}

/** An open session: header, its terminals and the live read-only diff. */
export function SessionPage({ session }: { session: Session }) {
  const active = session.status === "active";
  const worktree = useWorktree(session.id);
  useSessionTerminals(session.id, active, worktree);
  const panes = useTerminalsStore((s) => s.bySession[session.id]) ?? [];
  const addExtra = useTerminalsStore((s) => s.addExtra);
  const closeOne = useTerminalsStore((s) => s.closeOne);
  const openModal = useModalStore((s) => s.open);
  const [view, setView] = useState<SessionView>("terminals");
  const [editorError, setEditorError] = useState<string | null>(null);

  async function openEditor() {
    setEditorError(null);
    try {
      await openInVscode(session.id);
    } catch (error) {
      setEditorError(editorMessage(error));
    }
  }

  return (
    <div
      className={cn(
        "grid h-full min-h-0 grid-cols-[minmax(0,1fr)]",
        active ? "grid-rows-[auto_auto_minmax(0,1fr)]" : "grid-rows-[auto_minmax(0,1fr)]",
      )}
    >
      <PageHeader
        title={session.name}
        badge={
          <Tag tone={active ? "success" : "neutral"}>
            {t(active ? "sessions.page.active" : "sessions.page.saved")}
          </Tag>
        }
        subtitle={
          <span className="flex min-w-0 items-center gap-1 text-mono">
            <span className="max-w-[30%] truncate">{repoName(session.repo)}</span>
            <span className="max-w-[40%] truncate text-signal" title={session.branch}>
              ⎇ {session.branch}
            </span>
            <span className="min-w-0 flex-1 truncate" title={worktree ?? undefined}>
              {worktree ?? session.repo}
            </span>
          </span>
        }
        actions={
          active && (
            <>
              <NewTerminalMenu
                disabled={!worktree || panes.length === 0}
                onWorktree={() => worktree && addExtra(session.id, worktree, "worktree")}
                onRepo={() => addExtra(session.id, session.repo, "repo")}
              />
              <Tooltip content={t("sessions.page.save")}>
                <Button
                  className="w-4 px-0"
                  aria-label={t("sessions.page.save")}
                  onClick={() => openModal({ kind: "saveSession", sessionId: session.id })}
                >
                  <Check aria-hidden="true" size={16} />
                </Button>
              </Tooltip>
            </>
          )
        }
      />

      {active ? (
        <>
          <Tabs value={view} onValueChange={(value) => setView(value as SessionView)}>
            <UnderlineTabsList aria-label={t("sessions.page.views")}>
              <UnderlineTabsTrigger value="terminals">
                {t("sessions.page.tab.terminals", { count: panes.length })}
              </UnderlineTabsTrigger>
              <UnderlineTabsTrigger value="changes" disabled={worktree === null}>
                {t("sessions.page.tab.changes")}
              </UnderlineTabsTrigger>
            </UnderlineTabsList>
          </Tabs>
          <div className={cn("min-h-0 bg-canvas", view === "changes" && "p-2")}>
            {view === "terminals" && panes.length > 0 && (
              <Suspense fallback={null}>
                <PaneDock
                  key={session.id}
                  layoutName={session.id}
                  onClosePane={(id) => closeOne(session.id, id)}
                  panes={panes.map((pane, index) => ({
                    id: pane.id,
                    title: paneTitle(pane),
                    badge: t("sessions.page.pty", { number: index + 1 }),
                    resume: pane.resume,
                    closable: pane.kind === "extra",
                  }))}
                />
              </Suspense>
            )}
            {view === "changes" && worktree !== null && (
              <DiffPanel
                worktree={worktree}
                onOpenEditor={() => void openEditor()}
                error={editorError}
              />
            )}
          </div>
        </>
      ) : (
        <SavedSession session={session} />
      )}
    </div>
  );
}

type SessionView = "terminals" | "changes";
