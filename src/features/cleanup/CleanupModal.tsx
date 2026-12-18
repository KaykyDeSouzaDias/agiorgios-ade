import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { queueSave } from "@/features/sessions/saveQueue";
import { lockedSessionIds, useSaveQueueStore } from "@/features/sessions/saveQueue.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  bytesToFree,
  formatSize,
  loadCleanupRows,
  suggested,
  type CleanupRow,
} from "./cleanupRows";

function idle(days: number): string {
  if (days === 0) return t("cleanup.today");
  return t(days === 1 ? "cleanup.dayOne" : "cleanup.dayMany", { count: days });
}

function state(row: CleanupRow): { text: string; tone: string } {
  if (row.changed > 0) {
    return { text: t("cleanup.wip", { count: row.changed }), tone: "text-warn" };
  }
  return { text: t("cleanup.clean"), tone: "text-ok" };
}

/** Cleanup: save several active sessions at once to free their folders (branches and chats stay). */
export function CleanupModal({ onClose }: { onClose: () => void }) {
  const sessions = useSessionsStore((s) => s.sessions);
  const jobs = useSaveQueueStore((s) => s.jobs);
  const [rows, setRows] = useState<CleanupRow[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let current = true;
    void loadCleanupRows(useSessionsStore.getState().sessions).then((loaded) => {
      if (!current) return;
      setRows(loaded);
      setSelected(new Set(loaded.filter(suggested).map((r) => r.session.id)));
    });
    return () => {
      current = false;
    };
    // Read once when the dialog opens: the list must not shift under the user's checkboxes.
  }, []);

  const locked = lockedSessionIds(jobs);
  const shown = (rows ?? []).filter(
    (r) =>
      !locked.has(r.session.id) &&
      sessions.some((s) => s.id === r.session.id && s.status === "active"),
  );
  const chosen = shown.filter((r) => selected.has(r.session.id));
  const needsAccept = chosen.some((r) => r.ignored.length > 0);
  const canSave = chosen.length > 0 && (!needsAccept || accepted);

  function toggle(id: string) {
    setSelected((all) => {
      const next = new Set(all);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  /** Hands every chosen folder to the save queue (one at a time, in the background) and closes. */
  function save() {
    for (const row of chosen) queueSave(row.session, row.worktree, accepted);
    onClose();
  }

  return (
    <Modal
      title={t("cleanup.title")}
      description={t("cleanup.description")}
      widthClass="max-w-4xl"
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-mono tabular-nums text-signal">
            {t("cleanup.summary", { count: chosen.length, size: formatSize(bytesToFree(chosen)) })}
          </span>
          <Button variant="secondary" onClick={onClose}>
            {t("ui.cancel")}
          </Button>
          <Button disabled={!canSave} onClick={save}>
            {t("cleanup.submit")}
          </Button>
        </>
      }
    >
      {rows === null ? (
        <p className="text-nav text-fog">{t("cleanup.loading")}</p>
      ) : shown.length === 0 ? (
        <p className="text-nav text-fog">{t("cleanup.empty")}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="overflow-x-auto rounded-card border border-edge bg-canvas px-2">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-edge text-caption uppercase text-fog">
                  <th scope="col" className="w-4 py-1.5 pr-2">
                    <input
                      type="checkbox"
                      aria-label={t("cleanup.selectAll")}
                      className="accent-primary"
                      checked={chosen.length === shown.length}
                      onChange={(event) =>
                        setSelected(
                          new Set(event.target.checked ? shown.map((r) => r.session.id) : []),
                        )
                      }
                    />
                  </th>
                  <th scope="col" className="py-1.5 pr-2">
                    {t("cleanup.col.session")}
                  </th>
                  <th scope="col" className="py-1.5 pr-2">
                    {t("cleanup.col.folder")}
                  </th>
                  <th scope="col" className="py-1.5 pr-2">
                    {t("cleanup.col.state")}
                  </th>
                  <th scope="col" className="py-1.5 pr-2">
                    {t("cleanup.col.push")}
                  </th>
                  <th scope="col" className="py-1.5">
                    {t("cleanup.col.idle")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => {
                  const { session, health } = row;
                  const { text, tone } = state(row);
                  return (
                    <tr
                      key={session.id}
                      aria-selected={selected.has(session.id)}
                      className="border-b border-edge last:border-b-0"
                    >
                      <td className="py-1.5 pr-2 align-top">
                        <input
                          type="checkbox"
                          aria-label={t("cleanup.select", { name: session.name })}
                          className="accent-primary"
                          checked={selected.has(session.id)}
                          onChange={() => toggle(session.id)}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <div className="flex flex-col">
                          <span className="text-nav">{session.name}</span>
                          <span className="text-mono text-fog">{session.branch}</span>
                        </div>
                      </td>
                      <td className="py-1.5 pr-2 text-mono tabular-nums">
                        {formatSize(health.sizeBytes)}
                      </td>
                      <td className={cn("py-1.5 pr-2 text-nav", tone)}>
                        {text}
                        {row.ignored.length > 0 && (
                          <span className="block text-caption text-fog">
                            {t("cleanup.ignored", { count: row.ignored.length })}
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 pr-2 text-nav text-fog">
                        {t(health.pushed ? "cleanup.pushed" : "cleanup.notPushed")}
                      </td>
                      <td className="py-1.5 text-nav tabular-nums text-fog">
                        {idle(health.daysIdle)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {needsAccept && (
            <label className="flex items-center gap-1 text-caption">
              <input
                type="checkbox"
                className="accent-primary"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
              />
              {t("cleanup.accept")}
            </label>
          )}
        </div>
      )}
    </Modal>
  );
}
