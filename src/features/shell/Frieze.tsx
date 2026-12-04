import { Panel, type PanelTone } from "@/components/ui/panel";
import { EmptyState } from "@/components/ui/empty-state";
import { t } from "@/lib/i18n";

/** Warm and cool tones alternate across the frieze. */
const TONES: PanelTone[] = ["gold", "steel", "gold"];

/** Frieze: the row of full-bleed metope tiles that will hold the session list. Placeholder for now. */
export function Frieze() {
  return (
    <section aria-label={t("shell.frieze.label")} className="grid shrink-0 grid-cols-3 gap-1">
      {TONES.map((tone, index) => (
        <Panel key={index} tone={tone}>
          <EmptyState>{t("shell.frieze.empty")}</EmptyState>
        </Panel>
      ))}
    </section>
  );
}
