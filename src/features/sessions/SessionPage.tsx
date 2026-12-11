import { PanelRightClose, PanelRightOpen, Plus } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { PillTag } from "@/components/ui/pill-tag";
import { DiffPanel } from "@/features/diff/DiffPanel";
import { useModalStore } from "@/features/shell/modal.store";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { openInVscode, type EditorError } from "@/lib/system";
import { cn } from "@/lib/utils";
import { SavedSession } from "./SavedSession";
import { useSessionTerminals, useWorktree } from "./useSessionTerminals";

// The docking library is large and only a session screen needs it: it loads as its own chunk.
const PaneDock = lazy(() =>
  import("@/features/terminals/PaneDock").then((m) => ({ default: m.PaneDock })),
);

const TITLES = {
  claude: "sessions.page.claude",
  shell: "sessions.page.shell",
  extra: "sessions.page.extra",
} as const;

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
  const [diffOpen, setDiffOpen] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const showDiff = diffOpen && worktree !== null;
  const DiffIcon = diffOpen ? PanelRightClose : PanelRightOpen;

  async function openEditor() {
    setEditorError(null);
    try {
      await openInVscode(session.id);
    } catch (error) {
      setEditorError(editorMessage(error));
    }
  }

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2 p-2">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-edge pb-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1">
            <h1 className="truncate text-feature">{session.name}</h1>
            <PillTag tone={active ? "brand" : "neutral"}>
              {t(active ? "sessions.page.active" : "sessions.page.saved")}
            </PillTag>
            <span className="text-mono text-fog">{repoName(session.repo)}</span>
            <span className="text-mono text-signal">⎇ {session.branch}</span>
          </div>
          <p className="truncate text-mono text-fog" title={worktree ?? undefined}>
            {worktree ?? session.repo}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="secondary"
            disabled={!worktree || panes.length === 0}
            onClick={() => worktree && addExtra(session.id, worktree, "worktree")}
          >
            <Plus aria-hidden="true" size={16} />
            {t("sessions.page.extraWorktree")}
          </Button>
          <Button
            variant="secondary"
            disabled={!worktree || panes.length === 0}
            onClick={() => addExtra(session.id, session.repo, "repo")}
          >
            <Plus aria-hidden="true" size={16} />
            {t("sessions.page.extraRepo")}
          </Button>
          <Button variant="secondary" disabled={!active} onClick={() => setDiffOpen((o) => !o)}>
            <DiffIcon aria-hidden="true" size={16} />
            {t(diffOpen ? "sessions.page.hideDiff" : "sessions.page.showDiff")}
          </Button>
          <Button
            variant="brand"
            disabled={!active}
            onClick={() => openModal({ kind: "saveSession", sessionId: session.id })}
          >
            {t("sessions.page.save")}
          </Button>
        </div>
      </header>

      {active ? (
        <div
          className={cn(
            "grid min-h-0 gap-2",
            showDiff ? "grid-cols-[minmax(0,1fr)_minmax(320px,440px)]" : "grid-cols-1",
          )}
        >
          {panes.length > 0 && (
            <Suspense fallback={null}>
              <PaneDock
                key={session.id}
                layoutName={session.id}
                onClosePane={(id) => closeOne(session.id, id)}
                panes={panes.map((pane, index) => ({
                  id: pane.id,
                  title: t(TITLES[pane.kind]),
                  badge: t("sessions.page.pty", { number: index + 1 }),
                  closable: pane.kind === "extra",
                }))}
              />
            </Suspense>
          )}
          {showDiff && (
            <DiffPanel
              worktree={worktree}
              onOpenEditor={() => void openEditor()}
              error={editorError}
            />
          )}
        </div>
      ) : (
        <SavedSession session={session} />
      )}
    </div>
  );
}
