import { useState } from "react";
import { t } from "@/lib/i18n";
import type { ChangedFile } from "@/lib/diff";
import { cn } from "@/lib/utils";
import { DiffView } from "./DiffView";
import { useChangedFiles, useFileDiff } from "./useDiff";

const STATUS: Record<ChangedFile["status"], { letter: string; tone: string }> = {
  added: { letter: "A", tone: "text-ok" },
  untracked: { letter: "A", tone: "text-ok" },
  modified: { letter: "M", tone: "text-warn" },
  renamed: { letter: "R", tone: "text-warn" },
  deleted: { letter: "D", tone: "text-danger" },
  conflicted: { letter: "U", tone: "text-danger" },
};

/** Live, read-only view of a worktree's uncommitted changes. Nothing here can stage or commit. */
export function DiffPanel({
  worktree,
  onOpenEditor,
  error,
}: {
  worktree: string;
  onOpenEditor: () => void;
  /** Why VS Code could not open, if it could not. */
  error: string | null;
}) {
  const { files, failed } = useChangedFiles(worktree);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = files.find((f) => f.path === picked) ?? files[0] ?? null;
  const diff = useFileDiff(worktree, selected, files);

  return (
    <aside
      aria-label={t("diff.title")}
      className="grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-1 rounded-card border border-edge bg-surface p-2"
    >
      <div className="flex items-start justify-between gap-1 border-b border-edge pb-1">
        <div className="flex flex-col">
          <h2 className="text-nav">{t("diff.title")}</h2>
          <span className="flex gap-0.5 text-caption text-fog">
            {t("diff.subtitle")} ·
            <span className="tabular-nums">
              {t(files.length === 1 ? "diff.countOne" : "diff.countMany", { count: files.length })}
            </span>
          </span>
          {error && (
            <span role="alert" className="text-caption text-danger">
              {error}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenEditor}
          className="shrink-0 whitespace-nowrap text-nav text-signal hover:underline"
        >
          {t("sessions.page.vscode")}
        </button>
      </div>
      <ul className="scrollbar-minimal flex max-h-[40%] flex-col gap-0.5 overflow-y-auto border-b border-edge pb-1">
        {files.map((file) => (
          <li key={file.path}>
            <button
              type="button"
              aria-current={file.path === selected?.path ? "true" : undefined}
              onClick={() => setPicked(file.path)}
              className={cn(
                "flex w-full items-center gap-1 rounded-sm border border-transparent px-1 py-0.5 text-left text-mono hover:bg-canvas",
                file.path === selected?.path && "border-edge-strong bg-canvas",
              )}
            >
              <span aria-hidden="true" className={cn("w-1 shrink-0", STATUS[file.status].tone)}>
                {STATUS[file.status].letter}
              </span>
              <span className="min-w-0 flex-1 truncate">{file.path}</span>
              {!file.binary && (
                <span className="shrink-0 tabular-nums text-fog">
                  +{file.additions} −{file.deletions}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <div className="scrollbar-minimal min-h-0 overflow-auto rounded-sm border border-edge bg-canvas">
        {failed && <p className="p-1 text-caption text-danger">{t("diff.failed")}</p>}
        {!failed && files.length === 0 && (
          <p className="p-1 text-caption text-fog">{t("diff.clean")}</p>
        )}
        {diff && <DiffView diff={diff} />}
      </div>
    </aside>
  );
}
