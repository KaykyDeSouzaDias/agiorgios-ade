import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { SwitchRow } from "@/components/ui/switch";
import { useWorktreePreview } from "@/features/sessions/newSessionHooks";
import { pendingCreations, useQueueStore } from "@/features/sessions/queue.store";
import { branchProblem } from "@/features/sessions/newSessionRules";
import { useSessionsStore } from "@/features/sessions/sessions.store";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import type { Conversation } from "@/lib/store";
import { convertConversationFlow } from "./convert";
import { useConvertPreview } from "./useConvertPreview";

const SHOWN = 6;

/** The first few names, then how many more there are. */
function listed(names: string[]): string {
  const rest = names.length - SHOWN;
  return names.slice(0, SHOWN).join(", ") + (rest > 0 ? ` +${rest}` : "");
}

function Footer(props: {
  busy: boolean;
  canSubmit: boolean;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const { busy, canSubmit, onClose, onSubmit } = props;
  const label = busy ? "conversations.convert.submitting" : "conversations.convert.submit";
  return (
    <>
      <Button variant="secondary" disabled={busy} onClick={onClose}>
        {t("ui.cancel")}
      </Button>
      <Button disabled={!canSubmit} onClick={onSubmit}>
        {t(label)}
      </Button>
    </>
  );
}

/**
 * "Move to a session" (ADR 0017): the folder's repository gets a branch and a worktree, the changes
 * go with it, and the conversation becomes a session. The dialog says what stays behind and asks
 * consent for the one write to the base branch (an empty first commit, only in a repository with none).
 */
export function ConvertModal({
  conversation,
  onClose,
}: {
  conversation: Conversation;
  onClose: () => void;
}) {
  const workspaces = useWorkspacesStore((s) => s.workspaces);
  const activeId = useWorkspacesStore((s) => s.activeId);
  const sessions = useSessionsStore((s) => s.sessions);
  const jobs = useQueueStore((s) => s.jobs);
  const { preview, error: previewError } = useConvertPreview(conversation.id);
  const [workspaceId, setWorkspaceId] = useState(activeId ?? workspaces[0]?.id ?? "");
  const [chosenBase, setBase] = useState("");
  const [branch, setBranch] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const workspace = workspaces.find((w) => w.id === workspaceId);
  const repo = preview?.repo ?? "";
  const branches = preview?.branches ?? [];
  const base = branches.includes(chosenBase) ? chosenBase : (preview?.current ?? "");
  const unborn = preview !== null && !preview.hasCommits;
  const creating = pendingCreations(jobs).map((j) => j.request);
  const problem = branchProblem({ repo, branch, mode: "new", branches, sessions, creating });
  const worktree = useWorktreePreview(workspaceId, repo, branch);
  const ready = preview !== null && workspace !== undefined && base !== "" && branch !== "";
  const canSubmit = ready && !busy && problem === null && (!unborn || consent);

  async function submit() {
    if (!preview || !workspace) return;
    setBusy(true);
    setError(null);
    const result = await convertConversationFlow({
      conversation,
      workspace,
      base,
      branch,
      name,
      createInitialCommit: unborn && consent,
    });
    if (!result.ok) {
      setBusy(false);
      setError(result.message);
    } else if (result.warning) {
      setBusy(false);
      setWarning(result.warning);
    } else {
      onClose();
    }
  }

  if (warning) {
    return (
      <Modal
        title={t("conversations.convert.doneTitle")}
        description={t("conversations.convert.doneDescription")}
        onClose={onClose}
        footer={<Button onClick={onClose}>{t("conversations.convert.close")}</Button>}
      >
        <p role="alert" className="text-nav text-warn">
          {warning}
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      title={t("conversations.convert.title")}
      description={t("conversations.convert.description", { name: conversation.name })}
      onClose={onClose}
      footer={
        <Footer
          busy={busy}
          canSubmit={canSubmit}
          onClose={onClose}
          onSubmit={() => void submit()}
        />
      }
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) void submit();
        }}
      >
        {previewError && (
          <p role="alert" className="text-nav text-danger">
            {previewError}
          </p>
        )}
        {preview && (
          <p className="text-caption text-fog">
            {t("conversations.convert.scope", { repo: preview.repo })}
            {preview.subdir !== "" &&
              ` ${t("conversations.convert.subdir", { dir: preview.subdir })}`}
          </p>
        )}
        {workspaces.length === 0 ? (
          <p role="alert" className="text-nav text-danger">
            {t("conversations.convert.noWorkspace")}
          </p>
        ) : (
          <Select
            label={t("conversations.convert.workspace")}
            value={workspaceId}
            onValueChange={setWorkspaceId}
            options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
          />
        )}
        {unborn ? (
          <SwitchRow
            title={t("conversations.convert.initialCommit", { branch: base })}
            description={t("conversations.convert.initialCommitHint")}
            checked={consent}
            onCheckedChange={setConsent}
          />
        ) : (
          <Select
            mono
            label={t("sessions.new.base")}
            value={base}
            disabled={branches.length === 0}
            onValueChange={setBase}
            options={branches.map((b) => ({ value: b, label: b }))}
          />
        )}
        <Field
          mono
          invalid={problem !== null}
          label={t("sessions.new.branch")}
          placeholder="feat/from-conversation"
          value={branch}
          onChange={(event) => setBranch(event.target.value)}
        />
        {problem && (
          <p role="alert" className="text-caption text-danger">
            {t(problem)}
          </p>
        )}
        <Field
          label={t("sessions.new.name")}
          placeholder={conversation.name}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {worktree && (
          <p className="truncate text-mono text-fog" title={worktree}>
            {t("sessions.new.path")}: {worktree}
          </p>
        )}
        <p className="text-caption text-fog">{t("conversations.convert.moves")}</p>
        {preview && preview.ignored.length > 0 && (
          <p className="text-caption text-warn">
            {t("conversations.convert.stays", { files: listed(preview.ignored) })}
          </p>
        )}
        {error && (
          <p role="alert" className="text-nav text-danger">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
