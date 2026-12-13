import { Panel } from "@/components/ui/panel";
import { selectTerminalCount, useTerminalsStore } from "@/features/terminals/terminals.store";
import { t } from "@/lib/i18n";
import { UpdateControl } from "./UpdateControl";
import { useAppMemory } from "./useAppMemory";

/** Bottom bar, flush with the window: operational state on the left, the product promise on the right. */
export function StatusBar() {
  const terminals = useTerminalsStore(selectTerminalCount);
  const memory = useAppMemory();
  return (
    <Panel
      as="footer"
      tone="canvas"
      flush
      className="flex items-center justify-between gap-2 px-2 py-0.5"
    >
      <div className="flex items-center gap-1">
        <span aria-hidden="true" className="size-1 rounded-pill bg-ok" />
        <p className="text-caption text-fog">
          {t("shell.status.ready", {
            count: terminals,
            memory: memory === null ? "—" : `${memory} MB`,
          })}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <UpdateControl />
        <p className="text-caption text-fog">{t("shell.status.principles")}</p>
      </div>
    </Panel>
  );
}
