import { Panel } from "@/components/ui/panel";
import { t } from "@/lib/i18n";
import type { SessionUsage } from "@/lib/insights";
import type { Session } from "@/lib/store";
import { byModel, bySession, formatTokens, type TokenRow } from "./tokenTotals";

const COLUMNS = ["input", "output", "cacheRead", "cacheWrite"] as const;

function Table({ heading, rows }: { heading: string; rows: (TokenRow & { label: string })[] }) {
  return (
    <table className="w-full text-caption">
      <thead className="text-fog">
        <tr>
          <th className="py-0.5 text-left font-normal">{heading}</th>
          {COLUMNS.map((column) => (
            <th key={column} className="w-16 text-right font-normal">
              {t(`insights.tokens.${column}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-edge">
            <th scope="row" className="max-w-0 truncate py-0.5 text-left font-normal">
              {row.label}
            </th>
            {COLUMNS.map((column) => (
              <td key={column} className="text-right font-mono tabular-nums">
                {formatTokens(row.tokens[column])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What Claude Code spent in each session and with each model. `usage` is absent while loading. */
export function TokenUsagePanel({
  sessions,
  usage,
}: {
  sessions: Session[];
  usage: SessionUsage[] | undefined;
}) {
  const names = new Map(sessions.map((s) => [s.id, s.name]));
  return (
    <Panel tone="canvas" card className="flex flex-col gap-2">
      <div className="flex flex-col">
        <h2 className="text-subheading">{t("insights.tokens.title")}</h2>
        <span className="text-caption text-fog">{t("insights.tokens.subtitle")}</span>
      </div>
      {usage === undefined || usage.length === 0 ? (
        <p className="text-caption text-fog">
          {usage === undefined ? "—" : t("insights.tokens.empty")}
        </p>
      ) : (
        <>
          <Table
            heading={t("insights.tokens.session")}
            rows={bySession(usage).map((row) => ({ ...row, label: names.get(row.key) ?? row.key }))}
          />
          <Table
            heading={t("insights.tokens.model")}
            rows={byModel(usage).map((row) => ({ ...row, label: row.key }))}
          />
        </>
      )}
    </Panel>
  );
}
