import { Minus, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { selectActiveWorkspace, useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { closeWindow, minimizeWindow, toggleMaximizeWindow } from "@/lib/appWindow";
import { t } from "@/lib/i18n";

/** Custom title bar (the native one is off): brand on the left, window controls on the right. Drags the window. */
export function TitleBar() {
  const workspace = useWorkspacesStore(selectActiveWorkspace);
  return (
    <Panel
      as="header"
      tone="surface"
      flush
      data-tauri-drag-region
      className="flex items-center justify-between gap-2 border-b border-edge px-2 py-1"
    >
      <div data-tauri-drag-region className="flex items-center gap-1">
        <span aria-hidden="true" className="pointer-events-none size-1 rounded-pill bg-signal" />
        <p className="pointer-events-none text-nav">{t("app.name")}</p>
        {workspace && (
          <p className="pointer-events-none text-caption text-fog">
            · {workspace.name} ({t(`workspaces.rule.${workspace.rule}`)})
          </p>
        )}
      </div>
      <div role="group" aria-label={t("shell.titlebar.controls")} className="flex items-center">
        <Button
          variant="chrome"
          aria-label={t("shell.titlebar.minimize")}
          onClick={() => void minimizeWindow()}
        >
          <Minus aria-hidden="true" size={16} />
        </Button>
        <Button
          variant="chrome"
          aria-label={t("shell.titlebar.maximize")}
          onClick={() => void toggleMaximizeWindow()}
        >
          <Square aria-hidden="true" size={14} />
        </Button>
        <Button
          variant="chrome"
          className="hover:bg-primary hover:text-on-primary"
          aria-label={t("shell.titlebar.close")}
          onClick={() => void closeWindow()}
        >
          <X aria-hidden="true" size={16} />
        </Button>
      </div>
    </Panel>
  );
}
