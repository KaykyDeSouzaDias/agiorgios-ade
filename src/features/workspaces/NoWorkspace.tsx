import { FolderOpen, FolderPlus, ShieldCheck, SquareTerminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/shell/PageHeader";
import { useModalStore } from "@/features/shell/modal.store";
import { t } from "@/lib/i18n";
import { InsightCard } from "./InsightCard";
import { SaintGeorgeArt } from "./SaintGeorgeArt";

const INSIGHTS = [
  { key: "disk", icon: FolderOpen, iconClass: "text-fog" },
  { key: "sessions", icon: SquareTerminal, iconClass: "text-primary" },
  { key: "git", icon: ShieldCheck, iconClass: "text-ok" },
] as const;

/** Home with no workspace open: the page header, Saint George, and three local facts. */
export function NoWorkspace() {
  const openModal = useModalStore((s) => s.open);
  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        title={t("workspaces.none.title")}
        subtitle={t("workspaces.none.body")}
        actions={
          <Button onClick={() => openModal({ kind: "newWorkspace" })}>
            <FolderPlus aria-hidden="true" size={16} />
            {t("workspaces.none.create")}
          </Button>
        }
      />
      <SaintGeorgeArt />
      <div className="grid grid-cols-3 content-start gap-2 p-3">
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
  );
}
