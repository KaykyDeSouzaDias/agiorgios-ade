import { House, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { t } from "@/lib/i18n";

/** Left rail, flush with the title bar and status bar: Início, the workspace list and Nova sessão. */
export function WorkspaceRail() {
  return (
    <Panel
      as="nav"
      tone="surface"
      aria-label={t("shell.rail.label")}
      className="flex flex-col justify-between gap-2 border-r border-edge"
    >
      <div className="flex flex-col gap-2">
        <Button variant="nav" aria-current="page">
          <House aria-hidden="true" size={16} className="text-signal" />
          {t("shell.rail.home")}
        </Button>

        <div className="flex items-center justify-between gap-1 border-t border-edge pt-1">
          <h2 className="text-nav">{t("shell.rail.label")}</h2>
          <Button variant="icon" disabled aria-label={t("shell.rail.newWorkspace")}>
            <Plus aria-hidden="true" size={16} />
          </Button>
        </div>

        <div className="border-y border-edge py-2">
          <p className="text-nav text-fog">{t("shell.rail.empty")}</p>
        </div>
      </div>

      <Button disabled className="w-full">
        <Plus aria-hidden="true" size={16} />
        {t("shell.rail.newSession")}
      </Button>
    </Panel>
  );
}
