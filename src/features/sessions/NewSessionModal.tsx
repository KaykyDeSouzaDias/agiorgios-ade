import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { folderName } from "@/features/workspaces/slug";
import { useWorkspacesStore } from "@/features/workspaces/workspaces.store";
import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";
import { BranchFields } from "./BranchFields";
import { IgnoredFilesField } from "./IgnoredFilesField";
import { useBranches, useIgnoredChoice, useWorktreePreview } from "./newSessionHooks";
import { branchProblem, type BranchMode } from "./newSessionRules";
import { NewSessionWarning } from "./NewSessionWarning";
import { openSession } from "./openSession";
import { RepoField } from "./RepoField";
import { useSessionsStore } from "./sessions.store";

interface NewSessionModalProps {
  workspace: Workspace;
  /** A preset to start with; defaults to the workspace's first one. */
  initialRepo?: string;
  onClose: () => void;
}

/** New session: pick the repo and the branch, then pull the base and open the worktree. */
export function NewSessionModal({ workspace, initialRepo, onClose }: NewSessionModalProps) {
  const sessions = useSessionsStore((s) => s.sessions);
  const addSession = useSessionsStore((s) => s.add);
  const updateWorkspace = useWorkspacesStore((s) => s.update);
  const [repo, setRepo] = useState(initialRepo ?? workspace.presets[0]?.path ?? "");
  const [savePreset, setSavePreset] = useState(false);
  const [mode, setMode] = useState<BranchMode>("new");
  const [chosenBase, setBase] = useState("");
  const [branch, setBranch] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; pullFailed: boolean } | null>(null);

  const [warning, setWarning] = useState<string | null>(null);

  const { list, failed } = useBranches(repo);
  const ignored = useIgnoredChoice(repo);
  const ignoredLoading = ignored.files === null && !ignored.failed;
  const base = list?.branches.includes(chosenBase) ? chosenBase : (list?.current ?? "");
  const problem = branchProblem({ repo, branch, mode, branches: list?.branches ?? [], sessions });
  const worktree = useWorktreePreview(workspace.id, repo, branch);
  const filled = repo !== "" && base !== "" && branch !== "";
  const canSubmit = !busy && !ignoredLoading && filled && problem === null;

  function pickRepo(next: string) {
    setRepo(next);
    setBase("");
    setBranch("");
    setError(null);
  }

  async function submit(continueOnPullFailure = false) {
    setBusy(true);
    setError(null);
    const result = await openSession({
      workspace,
      repo,
      base,
      branch,
      mode,
      name,
      continueOnPullFailure,
      copyIgnored: ignored.selected,
    });
    if (!result.ok) {
      setBusy(false);
      setError(result);
      return;
    }
    const isPreset = workspace.presets.some((p) => p.path === repo);
    if (savePreset && !isPreset) {
      const presets = [...workspace.presets, { name: folderName(repo), path: repo }];
      await updateWorkspace(workspace.id, { presets });
    }
    addSession(result.session);
    if (result.warning) setWarning(result.warning);
    else onClose();
  }

  if (warning) return <NewSessionWarning warning={warning} onClose={onClose} />;

  return (
    <Modal
      title={t("sessions.new.title")}
      description={t("sessions.new.description", { workspace: workspace.name })}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button disabled={!canSubmit} onClick={() => void submit()}>
            {busy ? t("sessions.new.submitting") : t("sessions.new.submit")}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) void submit();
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
        {busy && (
          <p role="status" className="animate-pulse text-caption text-fog">
            {t("sessions.new.progress")}
          </p>
        )}
        {error && (
          <div role="alert" className="flex flex-col gap-1 text-nav text-danger">
            <p>{error.message}</p>
            {error.pullFailed && (
              <Button variant="secondary" className="self-start" onClick={() => void submit(true)}>
                {t("sessions.new.useLocalBase")}
              </Button>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
