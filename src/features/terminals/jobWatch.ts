import { useConversationsStore } from "@/features/conversations/conversations.store";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { t } from "@/lib/i18n";
import { onAgentEvent } from "@/lib/jobs";
import { notify } from "@/lib/notify";
import type { JobState } from "./jobStatus";
import { ownerOfPane } from "./jobStatus";
import { useJobsStore } from "./jobStatus.store";

/** The terminal an element belongs to: its card header or its body. */
function paneOf(element: EventTarget | null): string | undefined {
  return element instanceof Element
    ? element.closest<HTMLElement>("[data-pane-id]")?.dataset.paneId
    : undefined;
}

/**
 * Whether the user is looking at a terminal, with the window in front: on a session or conversation
 * tab, any of its terminals; in the mosaic, where everything is on screen, only the focused one.
 */
function looking(paneId: string): boolean {
  if (!document.hasFocus()) return false;
  const { mosaic, selectedId } = useSessionsStore.getState();
  return mosaic ? paneOf(document.activeElement) === paneId : ownerOfPane(paneId) === selectedId;
}

const NEWS: Partial<Record<JobState, "jobs.notify.done" | "jobs.notify.failed">> = {
  done: "jobs.notify.done",
  failed: "jobs.notify.failed",
};

function nameOf(owner: string): string | undefined {
  return (
    useSessionsStore.getState().sessions.find((s) => s.id === owner)?.name ??
    useConversationsStore.getState().conversations.find((c) => c.id === owner)?.name
  );
}

/** Tells about a terminal that now has something for a user who is not looking at it. */
function announce(paneId: string, state: JobState): void {
  const name = nameOf(ownerOfPane(paneId));
  const key = state === "attention" ? "jobs.notify.attention" : NEWS[state];
  if (name && key) void notify("Agiorgios", t(key, { name }));
}

/** Opening a tab (or coming back to the window on it) is looking at its terminals. */
function seeOpenTab(): void {
  if (!useSessionsStore.getState().mosaic) useJobsStore.getState().see(looking);
}

/** Clicking or typing in a terminal is looking at it, wherever it is shown. */
function seeTouched(event: Event): void {
  const touched = paneOf(event.target);
  if (touched) useJobsStore.getState().see((paneId) => paneId === touched);
}

const TOUCHES = ["pointerdown", "keydown"] as const;

/**
 * Listens to the hooks, notifies about what the user is not looking at and clears what they look
 * at. Returns the cleanup.
 */
export function watchJobs(): () => void {
  const listening = onAgentEvent((event) => useJobsStore.getState().agentEvent(event)).catch(
    () => undefined,
  );
  const unsubscribe = [
    useJobsStore.subscribe((s, previous) => {
      if (s.byPane === previous.byPane) return;
      for (const [paneId, job] of Object.entries(s.byPane)) {
        if (job.state === previous.byPane[paneId]?.state) continue;
        if (!looking(paneId)) announce(paneId, job.state);
        else s.see((id) => id === paneId);
      }
    }),
    useSessionsStore.subscribe(seeOpenTab),
  ];
  window.addEventListener("focus", seeOpenTab);
  // Capture: the terminal and the dock stop some of these from bubbling.
  TOUCHES.forEach((type) => window.addEventListener(type, seeTouched, true));
  return () => {
    void listening.then((unlisten) => unlisten?.());
    unsubscribe.forEach((stop) => stop());
    window.removeEventListener("focus", seeOpenTab);
    TOUCHES.forEach((type) => window.removeEventListener(type, seeTouched, true));
  };
}
