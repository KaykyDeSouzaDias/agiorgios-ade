import { MessageSquare } from "lucide-react";
import { selectOwnersState, useJobsStore } from "@/features/terminals/jobStatus.store";
import type { Session } from "@/lib/store";
import { StatusDot } from "./StatusDot";

/** The dot of a session or a conversation, following what its terminals are doing. */
export function OwnerDot({ id, status }: { id: string; status?: Session["status"] }) {
  const job = useJobsStore(selectOwnersState(id));
  return <StatusDot status={status} job={job} />;
}

/** The same for a conversation, which shows its own icon while it has nothing to tell. */
export function ConversationDot({ id }: { id: string }) {
  const job = useJobsStore(selectOwnersState(id));
  return job === "idle" ? (
    <MessageSquare aria-hidden="true" size={12} className="shrink-0" />
  ) : (
    <StatusDot job={job} />
  );
}

/** On a workspace: whether any of its sessions has something to tell. Nothing while all are quiet. */
export function WorkspaceDot({ sessionIds }: { sessionIds: string[] }) {
  const job = useJobsStore(selectOwnersState(...sessionIds));
  return job === "idle" ? null : <StatusDot job={job} />;
}
