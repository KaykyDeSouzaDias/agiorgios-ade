import { t } from "@/lib/i18n";
import { parseUnifiedDiff } from "@/lib/diffParse";
import type { FileDiff } from "@/lib/diff";
import { cn } from "@/lib/utils";

const ROW = { add: "bg-ok/10 text-ok", remove: "bg-danger/10 text-danger", context: "text-fog" };
const MARK = { add: "+", remove: "-", context: " " };

/** A file's diff, read only: hunks with old and new line numbers. */
export function DiffView({ diff }: { diff: FileDiff }) {
  if (diff.binary) return <p className="p-1 text-caption text-fog">{t("diff.binary")}</p>;
  const hunks = parseUnifiedDiff(diff.diff);
  if (hunks.length === 0) return <p className="p-1 text-caption text-fog">{t("diff.empty")}</p>;
  return (
    <div className="text-mono">
      {hunks.map((hunk) => (
        <div key={hunk.header}>
          <p className="bg-surface px-1 text-fog">{hunk.header}</p>
          {hunk.lines.map((line, index) => (
            <div
              key={`${hunk.header}:${index}`}
              className={cn("flex whitespace-pre px-1", ROW[line.kind])}
            >
              <span aria-hidden="true" className="w-4 shrink-0 text-right text-ash tabular-nums">
                {line.newLine ?? line.oldLine}
              </span>
              <span aria-hidden="true" className="w-2 shrink-0 text-center">
                {MARK[line.kind]}
              </span>
              <span>{line.text}</span>
            </div>
          ))}
        </div>
      ))}
      {diff.truncated && <p className="p-1 text-caption text-warn">{t("diff.truncated")}</p>}
    </div>
  );
}
