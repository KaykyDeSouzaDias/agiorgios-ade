import { useEffect, useRef, useState } from "react";
import { bytesToFree, loadCleanupRows, suggested } from "@/features/cleanup/cleanupRows";
import { activityEvents, workspaceInsights, type WorkspaceInsights } from "@/lib/insights";
import type { Session } from "@/lib/store";
import { summarize, type ActivitySummary } from "./activitySummary";
import { activityStart } from "./period";

export interface DiskUse {
  bytes: number;
  /** What the folder cleanup would pre-select: clean, pushed and idle. */
  reclaimable: number;
}

interface Loaded {
  key: string;
  activity?: WorkspaceInsights;
  disk?: DiskUse;
  time?: ActivitySummary;
}

async function readDisk(sessions: Session[]): Promise<DiskUse> {
  const rows = await loadCleanupRows(sessions);
  return { bytes: bytesToFree(rows), reclaimable: bytesToFree(rows.filter(suggested)) };
}

/**
 * The numbers of a workspace page, read again when its sessions change or the window comes back.
 * A number that is still loading, or could not be read, is left out.
 */
export function useWorkspaceInsights(workspaceId: string, sessions: Session[]) {
  const key = `${workspaceId}|${sessions.map((s) => `${s.id}:${s.status}`).join()}`;
  const [loaded, setLoaded] = useState<Loaded>({ key });
  // The array is new on every render; `key` says when its content is worth reading again.
  const latest = useRef(sessions);
  useEffect(() => {
    latest.current = sessions;
  });

  useEffect(() => {
    let stale = false;
    const put = (part: Partial<Loaded>) => {
      if (!stale) setLoaded((old) => (old.key === key ? { ...old, ...part } : { key, ...part }));
    };
    const read = () => {
      void workspaceInsights(workspaceId, activityStart(new Date()))
        .then((activity) => put({ activity }))
        .catch(() => undefined);
      void activityEvents()
        .then((events) => {
          const ids = new Set(latest.current.map((s) => s.id));
          put({ time: summarize(events, ids, new Date()) });
        })
        .catch(() => undefined);
      void readDisk(latest.current)
        .then((disk) => put({ disk }))
        .catch(() => undefined);
    };
    read();
    window.addEventListener("focus", read);
    return () => {
      stale = true;
      window.removeEventListener("focus", read);
    };
  }, [key, workspaceId]);

  return loaded.key === key ? loaded : { key };
}
