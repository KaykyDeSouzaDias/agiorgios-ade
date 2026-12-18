import { Minus, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Panel } from "@/components/ui/panel";
import { selectActiveWorkspace, useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { closeWindow, minimizeWindow, toggleMaximizeWindow } from "@/lib/appWindow";
import { t } from "@/lib/i18n";
import { SaveQueueBell } from "./SaveQueueBell";

/** Custom title bar (the native one is off): brand on the left, window controls on the right. Drags the window. */
export function TitleBar() {
  const workspace = useWorkspacesStore(selectActiveWorkspace);
  return (
    <Panel
      as="header"
      tone="canvas"
      flush
      data-tauri-drag-region
      className="flex items-center justify-between gap-2 px-1.5 pb-0.5 pt-1"
    >
      <div data-tauri-drag-region className="flex items-center gap-1">
        <span aria-hidden="true" className="pointer-events-none size-1 rounded-pill bg-primary" />
        <p className="pointer-events-none text-nav">{t("app.name")}</p>
        {workspace && (
          <p className="pointer-events-none text-caption text-fog">
            · {workspace.name} ({t(`workspaces.rule.${workspace.rule}`)})
          </p>
        )}
      </div>
      <div className="flex items-center gap-1">
        <SaveQueueBell />
        <div role="group" aria-label={t("shell.titlebar.controls")} className="flex items-center">
          <Tooltip content={t("shell.titlebar.minimize")}>
            <Button
              variant="chrome"
              aria-label={t("shell.titlebar.minimize")}
              onClick={() => void minimizeWindow()}
            >
              <Minus aria-hidden="true" size={16} />
            </Button>
          </Tooltip>
          <Tooltip content={t("shell.titlebar.maximize")}>
            <Button
              variant="chrome"
              aria-label={t("shell.titlebar.maximize")}
              onClick={() => void toggleMaximizeWindow()}
            >
              <Square aria-hidden="true" size={14} />
            </Button>
          </Tooltip>
          <Tooltip content={t("shell.titlebar.close")}>
            <Button
              variant="chrome"
              className="hover:bg-primary hover:text-on-primary"
              aria-label={t("shell.titlebar.close")}
              onClick={() => void closeWindow()}
            >
              <X aria-hidden="true" size={16} />
            </Button>
          </Tooltip>
        </div>
      </div>
    </Panel>
  );
}
