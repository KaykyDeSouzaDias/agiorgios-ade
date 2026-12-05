import { Code2, PanelRightClose, PanelRightOpen, Save } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PillTag } from "@/components/ui/pill-tag";
import { DiffPanel } from "@/features/diff/DiffPanel";
import { useModalStore } from "@/features/shell/modal.store";
import { TerminalPane } from "@/features/terminals/TerminalPane";
import { useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { openInVscode, type EditorError } from "@/lib/system";
import { cn } from "@/lib/utils";
import { SavedSession } from "./SavedSession";
import { useSessionTerminals, useWorktree } from "./useSessionTerminals";

const TITLES = { claude: "sessions.page.claude", shell: "sessions.page.shell" } as const;

function editorMessage(error: unknown): string {
  const code: EditorError = error === "worktree-missing" ? error : "vscode-not-found";
  return t(`sessions.page.editor.${code}`);
}

/** An open session: header, its terminals and the live read-only diff. */
export function SessionPage({ session }: { session: Session }) {
  const active = session.status === "active";
  const worktree = useWorktree(session.id);
  useSessionTerminals(session.id, active, worktree);
  const panes = useTerminalsStore((s) => s.bySession[session.id]) ?? [];
  const openModal = useModalStore((s) => s.open);
  const [diffOpen, setDiffOpen] = useState(true);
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
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)]">
      <div>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-edge px-2 py-1">
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex items-center gap-1">
              <h1 className="truncate text-subheading">{session.name}</h1>
              <PillTag tone={active ? "brand" : "neutral"}>
                {t(active ? "sessions.page.active" : "sessions.page.saved")}
              </PillTag>
            </div>
            <p className="truncate text-mono text-fog" title={worktree ?? undefined}>
              {session.branch} · {worktree ?? session.repo}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="secondary" disabled={!active} onClick={() => void openEditor()}>
              <Code2 aria-hidden="true" size={16} />
              {t("sessions.page.vscode")}
            </Button>
            <Button variant="secondary" disabled={!active} onClick={() => setDiffOpen((o) => !o)}>
              <DiffIcon aria-hidden="true" size={16} />
              {t(diffOpen ? "sessions.page.hideDiff" : "sessions.page.showDiff")}
            </Button>
            <Button
              disabled={!active}
              onClick={() => openModal({ kind: "saveSession", sessionId: session.id })}
            >
              <Save aria-hidden="true" size={16} />
              {t("sessions.page.save")}
            </Button>
          </div>
        </header>
        {editorError && (
          <p role="alert" className="border-b border-edge px-2 py-1 text-nav text-danger">
            {editorError}
          </p>
        )}
      </div>

      {active ? (
        <div
          className={cn(
            "grid min-h-0",
            showDiff ? "grid-cols-[minmax(0,1fr)_minmax(280px,38%)]" : "grid-cols-1",
          )}
        >
          <div className="grid min-h-0 min-w-0 grid-cols-2">
            {panes.map((pane) => (
              <TerminalPane key={pane.id} paneId={pane.id} title={t(TITLES[pane.kind])} />
            ))}
          </div>
          {showDiff && <DiffPanel worktree={worktree} />}
        </div>
      ) : (
        <SavedSession session={session} />
      )}
    </div>
  );
}
