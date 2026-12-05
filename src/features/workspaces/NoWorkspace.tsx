import { FolderOpen, Plus, ShieldCheck, SquareTerminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useModalStore } from "@/features/shell/modal.store";
import { t } from "@/lib/i18n";
import { InsightCard } from "./InsightCard";
import { SaintGeorgeArt } from "./SaintGeorgeArt";

const INSIGHTS = [
  { key: "disk", icon: FolderOpen, iconClass: "text-fog" },
  { key: "sessions", icon: SquareTerminal, iconClass: "text-signal" },
  { key: "git", icon: ShieldCheck, iconClass: "text-ok" },
] as const;

/** Home with no workspace open: Saint George, what to do next, and three local facts. */
export function NoWorkspace() {
  const openModal = useModalStore((s) => s.open);
  return (
    <div className="flex min-h-full flex-col">
      <SaintGeorgeArt />
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-3">
        <div className="flex w-full max-w-4xl flex-col items-center gap-2 text-center">
          <div className="flex max-w-prose flex-col items-center gap-1">
            <p className="text-caption text-signal uppercase">{t("workspaces.none.eyebrow")}</p>
            <h1 className="text-section">{t("workspaces.none.title")}</h1>
            <p className="text-body-relaxed text-fog text-pretty">{t("workspaces.none.body")}</p>
          </div>

          <Button onClick={() => openModal({ kind: "newWorkspace" })}>
            <Plus aria-hidden="true" size={16} />
            {t("workspaces.none.create")}
          </Button>

          <div className="grid w-full grid-cols-3 gap-1 pt-1">
            {INSIGHTS.map(({ key, icon, iconClass }) => (
              <InsightCard
                key={key}
                icon={icon}
                iconClass={iconClass}
                label={t(`workspaces.insight.${key}.label`)}
                value={t(`workspaces.insight.${key}.value`)}
                text={t(`workspaces.insight.${key}.text`)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
