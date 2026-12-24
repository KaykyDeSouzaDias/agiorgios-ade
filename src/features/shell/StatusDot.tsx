import type { JobState } from "@/features/terminals/jobStatus";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Each job state has its own colour, and its own movement or ring so colour is not the only cue. */
const JOB: Record<Exclude<JobState, "idle">, string> = {
  working: "bg-warn animate-pulse",
  attention: "bg-signal ring-2 ring-signal/50 animate-pulse",
  done: "bg-ok ring-2 ring-ok/50",
  failed: "bg-danger ring-2 ring-danger/50",
};

interface StatusDotProps {
  status?: Session["status"];
  /** What the terminals are doing; `idle` shows the plain session dot. */
  job?: JobState;
}

/**
 * The dot before a name in the rail, the tabs and a terminal's header: filled = active, hollow =
 * saved, and while there is something to tell, the job state (also said to screen readers).
 */
export function StatusDot({ status = "active", job = "idle" }: StatusDotProps) {
  const label = job === "idle" ? undefined : t(`jobs.state.${job}`);
  return (
    <>
      <span
        aria-hidden="true"
        data-status={status}
        data-job={job}
        title={label}
        className={cn(
          "size-1 shrink-0 rounded-pill",
          job !== "idle" ? JOB[job] : status === "active" ? "bg-ok" : "border border-fog",
        )}
      />
      {label && <span className="sr-only">{label}</span>}
    </>
  );
}
