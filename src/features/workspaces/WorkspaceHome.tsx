import { EmptyState } from "@/components/ui/empty-state";
import { PillTag } from "@/components/ui/pill-tag";
import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";

/**
 * The workspace's own page: what it is and, below, its sessions. It holds no terminals; those live
 * only inside a session (docs/contexts/sessions).
 */
export function WorkspaceHome({ workspace }: { workspace: Workspace }) {
  return (
    <div className="flex flex-col gap-3 p-3">
      <header className="flex flex-col gap-1 border-b border-edge pb-2">
        <div className="flex flex-wrap items-center gap-1">
          <h1 className="text-feature">{workspace.name}</h1>
          <PillTag tone="neutral">{t(`workspaces.rule.${workspace.rule}`)}</PillTag>
          <span className="text-mono text-fog">{workspace.slug}</span>
        </div>
        <p className="text-nav text-fog">{t(`workspaces.rule.${workspace.rule}Hint`)}</p>
      </header>

      <section aria-labelledby="ws-sessions" className="flex flex-col gap-1">
        <h2 id="ws-sessions" className="text-nav">
          {t("workspaces.home.sessions")}
        </h2>
        <EmptyState>{t("workspaces.home.noSessions")}</EmptyState>
      </section>

      <section aria-labelledby="ws-repos" className="flex flex-col gap-1">
        <h2 id="ws-repos" className="text-nav">
          {t("workspaces.new.presets")}
        </h2>
        {workspace.presets.length === 0 ? (
          <EmptyState>{t("workspaces.home.noRepos")}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-1">
            {workspace.presets.map((preset) => (
              <li
                key={preset.path}
                className="flex items-center justify-between gap-2 rounded-card border border-edge bg-canvas px-2 py-1"
              >
                <span className="text-nav">{preset.name}</span>
                <span className="truncate text-mono text-fog">{preset.path}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
