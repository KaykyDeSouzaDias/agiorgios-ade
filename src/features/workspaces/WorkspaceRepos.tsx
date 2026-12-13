import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useModalStore } from "@/features/shell/modal.store";
import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";

/** The workspace's repo presets, with its agent rule and a way into the edit dialog. */
export function WorkspaceRepos({ workspace }: { workspace: Workspace }) {
  const openModal = useModalStore((s) => s.open);
  const { presets } = workspace;
  return (
    <Panel tone="canvas" card className="flex flex-col justify-between gap-2">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between border-b border-edge pb-1">
          <h2 className="text-subheading">{t("workspaces.home.repos")}</h2>
          <span className="text-mono text-fog tabular-nums">
            {t("workspaces.home.presetCount", { count: presets.length })}
          </span>
        </div>
        {presets.length === 0 && (
          <p className="text-nav text-fog">{t("workspaces.home.noRepos")}</p>
        )}
        {presets.map((preset) => (
          <Panel key={preset.path} tone="surface" card className="flex flex-col gap-0.5 p-1">
            <span className="text-nav">{preset.name}</span>
            <span className="truncate text-mono text-fog">{preset.path}</span>
            <div className="flex items-center justify-between gap-1 pt-0.5">
              <span className="truncate text-caption text-fog">
                {preset.preparationCommand
                  ? t("workspaces.home.script", { command: preset.preparationCommand })
                  : t("workspaces.home.noScript")}
              </span>
              <Button
                variant="ghost"
                className="h-auto shrink-0 px-0 text-signal hover:bg-transparent hover:underline"
                onClick={() =>
                  openModal({ kind: "newSession", workspaceId: workspace.id, repo: preset.path })
                }
              >
                {t("workspaces.home.openSession")}
              </Button>
            </div>
          </Panel>
        ))}
      </div>
      <div className="flex items-center justify-between gap-1 border-t border-edge pt-1">
        <span className="text-caption text-fog">{t(`workspaces.home.rule.${workspace.rule}`)}</span>
        <Button
          variant="secondary"
          className="shrink-0"
          onClick={() => openModal({ kind: "editWorkspace", id: workspace.id })}
        >
          {t("workspaces.home.configure")}
        </Button>
      </div>
    </Panel>
  );
}
