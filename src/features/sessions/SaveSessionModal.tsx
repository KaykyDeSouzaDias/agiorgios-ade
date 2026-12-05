import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { diffChangedFiles } from "@/lib/diff";
import { sessionIgnoredFiles } from "@/lib/funnel";
import { t } from "@/lib/i18n";
import type { Session } from "@/lib/store";
import { saveSessionFlow } from "./lifecycle";
import { useWorktree } from "./useSessionTerminals";

const SHOWN = 8;

interface Preview {
  worktree: string;
  changed: number;
  ignored: string[];
}

/** What Save will do to the folder: how many changes go into the WIP commit, what is lost. */
function usePreview(worktree: string | null): Preview | null {
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => {
    if (!worktree) return;
    let current = true;
    Promise.all([diffChangedFiles(worktree), sessionIgnoredFiles(worktree)])
      .then(
        ([files, ignored]) => current && setPreview({ worktree, changed: files.length, ignored }),
      )
      // Without a preview the save itself still refuses to lose ignored files unasked.
      .catch(() => current && setPreview({ worktree, changed: 0, ignored: [] }));
    return () => {
      current = false;
    };
  }, [worktree]);

  return preview?.worktree === worktree ? preview : null;
}

function summary(preview: Preview | null, name: string): string {
  if (preview === null) return t("sessions.save.loading");
  if (preview.changed === 0) return t("sessions.save.clean");
  return t("sessions.save.wip", { count: preview.changed, name });
}

/** Save session: WIP commit if dirty, list the ignored files that go with the folder, then remove it. */
export function SaveSessionModal({ session, onClose }: { session: Session; onClose: () => void }) {
  const worktree = useWorktree(session.id);
  const preview = usePreview(worktree);
  const [accepted, setAccepted] = useState(false);
  const [late, setLate] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ignored = late ?? preview?.ignored ?? [];
  const canSave = !busy && preview !== null && (ignored.length === 0 || accepted);

  async function save() {
    if (!worktree) return;
    setBusy(true);
    setError(null);
    const result = await saveSessionFlow(session, worktree, accepted);
    if (result.ok) {
      onClose();
      return;
    }
    setBusy(false);
    setError(result.message);
    if (result.ignored) {
      setLate(result.ignored);
      setAccepted(false);
    }
  }

  return (
    <Modal
      title={t("sessions.save.title")}
      description={t("sessions.save.description", { name: session.name })}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button disabled={!canSave} onClick={() => void save()}>
            {busy ? t("sessions.save.saving") : t("sessions.save.submit")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <p className="text-nav">{summary(preview, session.name)}</p>
        <p className="text-caption text-fog">
          {t("sessions.save.kept", { branch: session.branch })}
        </p>
        {ignored.length > 0 && (
          <section className="flex flex-col gap-1 rounded-card border border-edge bg-canvas p-2">
            <h2 className="text-nav text-warn">{t("sessions.save.ignoredTitle")}</h2>
            <ul className="text-mono text-fog">
              {ignored.slice(0, SHOWN).map((path) => (
                <li key={path}>{path}</li>
              ))}
              {ignored.length > SHOWN && (
                <li>{t("sessions.save.more", { count: ignored.length - SHOWN })}</li>
              )}
            </ul>
            <label className="flex items-center gap-1 text-caption">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
                className="accent-primary"
              />
              {t("sessions.save.accept")}
            </label>
          </section>
        )}
        {error && (
          <p role="alert" className="text-nav text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
