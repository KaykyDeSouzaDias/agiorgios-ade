import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useModalStore } from "@/features/shell/modal.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { resumeSessionFlow } from "./lifecycle";

/** A saved session: no folder, no terminals; the branch and the conversation wait for Resume. */
export function SavedSession({ session }: { session: Session }) {
  const workspace = useWorkspacesStore((s) =>
    s.workspaces.find((w) => w.id === session.workspaceId),
  );
  const openModal = useModalStore((s) => s.open);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function resume() {
    setBusy(true);
    setMessage(null);
    const result = await resumeSessionFlow(session, workspace);
    setBusy(false);
    if (!result.ok) setMessage(result.message);
    else if (result.warning) setMessage(result.warning);
  }

  return (
    <div className="flex flex-col gap-2 p-3">
      <Panel tone="canvas" card className="flex flex-col gap-1">
        <h2 className="text-subheading">{t("sessions.saved.title")}</h2>
        <p className="text-nav text-fog">{t("sessions.saved.body")}</p>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-mono">
          <dt className="text-fog">{t("sessions.saved.branch")}</dt>
          <dd className="truncate">{session.branch}</dd>
          <dt className="text-fog">{t("sessions.saved.base")}</dt>
          <dd className="truncate">{session.baseBranch}</dd>
          <dt className="text-fog">{t("sessions.saved.repo")}</dt>
          <dd className="truncate">{session.repo}</dd>
          <dt className="text-fog">{t("sessions.saved.conversations")}</dt>
          <dd>{session.conversations.length}</dd>
        </dl>
      </Panel>
      {message && (
        <p role="alert" className="text-nav text-danger">
          {message}
        </p>
      )}
      <div className="flex items-center gap-1">
        <Button disabled={busy} onClick={() => void resume()}>
          <RotateCcw aria-hidden="true" size={16} />
          {busy ? t("sessions.saved.resuming") : t("sessions.saved.resume")}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => openModal({ kind: "deleteSession", sessionId: session.id })}
        >
          <Trash2 aria-hidden="true" size={16} />
          {t("sessions.saved.delete")}
        </Button>
      </div>
    </div>
  );
}
