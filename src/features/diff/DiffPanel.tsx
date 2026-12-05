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
export function DiffPanel({ worktree }: { worktree: string }) {
  const { files, failed } = useChangedFiles(worktree);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = files.find((f) => f.path === picked) ?? files[0] ?? null;
  const diff = useFileDiff(worktree, selected, files);

  return (
    <aside
      aria-label={t("diff.title")}
      className="grid min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] border-l border-edge bg-canvas"
    >
      <h2 className="flex items-center justify-between border-b border-edge px-1.5 py-1 text-nav">
        {t("diff.title")}
        <span className="text-mono text-fog tabular-nums">
          {t(files.length === 1 ? "diff.countOne" : "diff.countMany", { count: files.length })}
        </span>
      </h2>
      <ul className="scrollbar-minimal max-h-[40%] overflow-y-auto border-b border-edge">
        {files.map((file) => (
          <li key={file.path}>
            <button
              type="button"
              aria-current={file.path === selected?.path ? "true" : undefined}
              onClick={() => setPicked(file.path)}
              className={cn(
                "flex w-full items-center gap-1 px-1.5 py-0.5 text-left text-mono hover:bg-surface",
                file.path === selected?.path && "bg-surface",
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
      <div className="scrollbar-minimal min-h-0 overflow-auto">
        {failed && <p className="p-1 text-caption text-danger">{t("diff.failed")}</p>}
        {!failed && files.length === 0 && (
          <p className="p-1 text-caption text-fog">{t("diff.clean")}</p>
        )}
        {diff && <DiffView diff={diff} />}
      </div>
    </aside>
  );
}
