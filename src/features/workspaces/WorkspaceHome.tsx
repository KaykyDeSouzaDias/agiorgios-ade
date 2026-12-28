import { CircleCheck, Clock, HardDrive, Hourglass, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Tag } from "@/components/ui/tag";
import { formatSize } from "@/features/cleanup/cleanupRows";
import { formatDuration } from "@/features/insights/duration";
import { finishedRecently } from "@/features/insights/period";
import { TokenUsagePanel } from "@/features/insights/TokenUsagePanel";
import { useWorkspaceInsights, type DiskUse } from "@/features/insights/useWorkspaceInsights";
import { PageHeader } from "@/features/shell/PageHeader";
import { useModalStore } from "@/features/shell/modal.store";
import { sessionsOfWorkspace, useSessionsStore } from "@/features/sessions/sessions.store";
import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";
import { ActivityChart } from "./ActivityChart";
import { InsightCard } from "./InsightCard";
import { WorkspaceRepos } from "./WorkspaceRepos";

const NO_DATA = "—";

/** With no active session there is no folder, so nothing needs to be measured. */
function diskValue(active: number, disk: DiskUse | undefined): string {
  if (active === 0 || disk?.bytes === 0) return "0 MB";
  return disk ? formatSize(disk.bytes) : NO_DATA;
}

function DiskCard({ workspace, active, disk }: DiskCardProps) {
  const openModal = useModalStore((s) => s.open);
  const reclaimable = disk?.reclaimable ?? 0;
  return (
    <InsightCard
      icon={HardDrive}
      iconClass="text-warn"
      label={t("workspaces.home.disk.label")}
      value={diskValue(active, disk)}
      text={
        reclaimable > 0
          ? t("workspaces.home.disk.reclaimable", { size: formatSize(reclaimable) })
          : t("workspaces.home.disk.text", { count: workspace.presets.length })
      }
      action={
        reclaimable > 0 && (
          <Button variant="ghost" onClick={() => openModal({ kind: "cleanup" })}>
            {t("workspaces.home.disk.review")}
          </Button>
        )
      }
    />
  );
}

interface DiskCardProps {
  workspace: Workspace;
  active: number;
  disk: DiskUse | undefined;
}

/**
 * The workspace's own page: what it is, a few numbers and its repositories. It holds no terminals;
 * those live only inside a session. Cards without a data source yet show "—" (see the real-data issue).
 */
export function WorkspaceHome({ workspace }: { workspace: Workspace }) {
  const all = useSessionsStore((s) => s.sessions);
  const openModal = useModalStore((s) => s.open);
  const own = sessionsOfWorkspace(all, workspace.id);
  const active = own.filter((s) => s.status === "active").length;
  const saved = own.length - active;
  const { activity, disk, time } = useWorkspaceInsights(workspace.id, own);

  return (
    <div className="flex flex-col">
      <PageHeader
        title={workspace.name}
        badge={
          <>
            <Tag tone="neutral" className="text-ink">
              {t(`workspaces.rule.${workspace.rule}`)}
            </Tag>
            <Tag>
              {active === 1
                ? t("workspaces.home.openOne")
                : t("workspaces.home.openMany", { count: active })}
            </Tag>
          </>
        }
        subtitle={
          own.length === 0
            ? t("workspaces.home.emptyBody")
            : t("workspaces.home.body", { active, saved })
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => openModal({ kind: "editWorkspace", id: workspace.id })}
            >
              <Pencil aria-hidden="true" size={16} />
              {t("workspaces.home.edit")}
            </Button>
            <Button onClick={() => openModal({ kind: "newSession", workspaceId: workspace.id })}>
              <Plus aria-hidden="true" size={16} />
              {t("shell.rail.newSession")}
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-3 p-3">
        <div className="grid grid-cols-4 gap-2">
          <InsightCard
            icon={CircleCheck}
            iconClass="text-ok"
            label={t("workspaces.home.done.label")}
            value={String(finishedRecently(own))}
            text={t("workspaces.home.done.text", { active, saved })}
          />
          <InsightCard
            icon={Clock}
            iconClass="text-primary"
            label={t("workspaces.home.time.label")}
            value={time ? formatDuration(time.agentMs) : NO_DATA}
            text={t("workspaces.home.time.text", {
              time: formatDuration(time?.perSessionMs ?? 0),
            })}
          />
          <InsightCard
            icon={Hourglass}
            iconClass="text-signal"
            label={t("workspaces.home.waiting.label")}
            value={time ? formatDuration(time.waitingMs) : NO_DATA}
            text={t("workspaces.home.waiting.text", {
              time: formatDuration(time?.answerMs ?? 0),
            })}
          />
          <DiskCard workspace={workspace} active={active} disk={disk} />
        </div>

        <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
          <Panel tone="canvas" card className="flex flex-col justify-between gap-2">
            <div className="flex flex-col">
              <h2 className="text-subheading">{t("workspaces.chart.title")}</h2>
              <span className="text-caption text-fog">{t("workspaces.chart.subtitle")}</span>
              <ul className="mt-1 flex items-center gap-2 text-caption text-fog">
                <li className="flex items-center gap-1">
                  <span aria-hidden="true" className="size-1 rounded-sm bg-signal" />
                  {t("workspaces.chart.claude")}
                </li>
                <li className="flex items-center gap-1">
                  <span aria-hidden="true" className="size-1 rounded-sm bg-paper" />
                  {t("workspaces.chart.others")}
                </li>
              </ul>
            </div>
            <ActivityChart days={time?.days} />
            <div className="flex items-center justify-between gap-1 border-t border-edge pt-1 text-mono text-fog">
              <span>{t("workspaces.chart.peak", { value: time?.peak ?? NO_DATA })}</span>
              <span>{t("workspaces.chart.commits", { value: activity?.commits ?? NO_DATA })}</span>
            </div>
          </Panel>
          <WorkspaceRepos workspace={workspace} />
        </div>

        <TokenUsagePanel sessions={own} usage={activity?.usage} />
      </div>
    </div>
  );
}
