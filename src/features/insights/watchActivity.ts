import { idleJob, type PaneJob } from "@/features/terminals/jobStatus";
import { useJobsStore } from "@/features/terminals/jobStatus.store";
import { recordActivity, type Phase } from "@/lib/insights";

/** What a terminal's job counts as. A result waiting to be seen is no longer work. */
function phaseOf(job: PaneJob): Phase {
  if (job.state === "working") return job.agent ? "working" : "shell";
  return job.state === "attention" ? "waiting" : "idle";
}

/** Records each terminal that changes phase, a closed one included. Returns the cleanup. */
export function watchActivity(): () => void {
  return useJobsStore.subscribe(({ byPane }, previous) => {
    if (byPane === previous.byPane) return;
    for (const pane of new Set([...Object.keys(byPane), ...Object.keys(previous.byPane)])) {
      const phase = phaseOf(byPane[pane] ?? idleJob);
      if (phase !== phaseOf(previous.byPane[pane] ?? idleJob)) {
        // A lost line only costs a number.
        void recordActivity(pane, phase).catch(() => undefined);
      }
    }
  });
}
