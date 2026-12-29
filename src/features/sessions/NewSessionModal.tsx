import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";
import { BranchFields } from "./BranchFields";
import { IgnoredFilesField } from "./IgnoredFilesField";
import { useBranches, useIgnoredChoice, useWorktreePreview } from "./newSessionHooks";
import { branchProblem, type BranchMode } from "./newSessionRules";
import { queueCreate } from "./queue";
import { pendingCreations, useQueueStore, type CreateRequest } from "./queue.store";
import { RepoField } from "./RepoField";
import { useSessionsStore } from "./sessions.store";

interface NewSessionModalProps {
  workspace: Workspace;
  /** A preset to start with; defaults to the workspace's first one. */
  initialRepo?: string;
  /** A creation that failed, to fix and send again. */
  draft?: CreateRequest;
  onClose: () => void;
}

/** New session: pick the repo and the branch; the queue pulls the base and opens the worktree. */
export function NewSessionModal({ workspace, initialRepo, draft, onClose }: NewSessionModalProps) {
  const sessions = useSessionsStore((s) => s.sessions);
  const jobs = useQueueStore((s) => s.jobs);
  const [repo, setRepo] = useState(draft?.repo ?? initialRepo ?? workspace.presets[0]?.path ?? "");
  const [savePreset, setSavePreset] = useState(draft?.savePreset ?? false);
  const [mode, setMode] = useState<BranchMode>(draft?.mode ?? "new");
  const [chosenBase, setBase] = useState(draft?.base ?? "");
  const [branch, setBranch] = useState(draft?.branch ?? "");
  const [name, setName] = useState(draft?.name ?? "");

  const { list, failed } = useBranches(repo);
  const ignored = useIgnoredChoice(repo, draft);
  const ignoredLoading = ignored.files === null && !ignored.failed;
  const base = list?.branches.includes(chosenBase) ? chosenBase : (list?.current ?? "");
  const problem = branchProblem({
    repo,
    branch,
    mode,
    branches: list?.branches ?? [],
    sessions,
    creating: pendingCreations(jobs).map((j) => j.request),
  });
  const worktree = useWorktreePreview(workspace.id, repo, branch);
  const filled = repo !== "" && base !== "" && branch !== "";
  const canSubmit = !ignoredLoading && filled && problem === null;

  function pickRepo(next: string) {
    setRepo(next);
    setBase("");
    setBranch("");
  }

  function submit() {
    queueCreate({
      workspaceId: workspace.id,
      repo,
      base,
      branch,
      mode,
      name,
      savePreset,
      continueOnPullFailure: false,
      copyIgnored: ignored.selected,
    });
    onClose();
  }

  return (
    <Modal
      title={t("sessions.new.title")}
      description={t("sessions.new.description", { workspace: workspace.name })}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("ui.cancel")}
          </Button>
          <Button disabled={!canSubmit} onClick={submit}>
            {t("sessions.new.submit")}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) submit();
        }}
      >
        <RepoField
          presets={workspace.presets}
          value={repo}
          onChange={pickRepo}
          savePreset={savePreset}
          onSavePreset={setSavePreset}
        />
        {failed && (
          <p role="alert" className="text-caption text-danger">
            {t("sessions.new.branchesFailed")}
          </p>
        )}
        <BranchFields
          mode={mode}
          onMode={(next) => {
            setMode(next);
            setBranch("");
          }}
          base={base}
          onBase={setBase}
          branch={branch}
          onBranch={setBranch}
          branches={list}
          problem={problem ? t(problem) : null}
        />
        <Field
          label={t("sessions.new.name")}
          placeholder={t("sessions.new.namePlaceholder")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <IgnoredFilesField {...ignored} />
        {worktree && (
          <p className="truncate text-mono text-fog" title={worktree}>
            {t("sessions.new.path")}: {worktree}
          </p>
        )}
        <p className="text-caption text-fog">{t("sessions.new.background")}</p>
      </form>
    </Modal>
  );
}
