import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { t } from "@/lib/i18n";
import type { Workspace, WorkspacePatch } from "@/lib/store";
import { describeStoreError } from "@/lib/storeErrors";
import { RuleField } from "./RuleField";
import { useWorkspacesStore } from "./workspaces.store";

interface EditWorkspaceModalProps {
  workspace: Workspace;
  onClose: () => void;
}

/** Rename a workspace or change its rule. The slug stays: it is part of every worktree path. */
export function EditWorkspaceModal({ workspace, onClose }: EditWorkspaceModalProps) {
  const update = useWorkspacesStore((s) => s.update);
  const error = useWorkspacesStore((s) => s.error);
  const clearError = useWorkspacesStore((s) => s.clearError);
  const [name, setName] = useState(workspace.name);
  const [rule, setRule] = useState(workspace.rule);
  const [busy, setBusy] = useState(false);

  useEffect(() => clearError, [clearError]);

  const patch: WorkspacePatch = {};
  if (name.trim() !== workspace.name) patch.name = name;
  if (rule !== workspace.rule) patch.rule = rule;
  const canSave = !busy && name.trim() !== "" && Object.keys(patch).length > 0;

  async function submit() {
    setBusy(true);
    const saved = await update(workspace.id, patch);
    setBusy(false);
    if (saved) onClose();
  }

  return (
    <Modal
      title={t("workspaces.edit.title", { name: workspace.name })}
      description={t("workspaces.edit.description")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("ui.cancel")}
          </Button>
          <Button disabled={!canSave} onClick={() => void submit()}>
            {t("workspaces.edit.submit")}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSave) void submit();
        }}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_200px] gap-1">
          <Field
            label={t("workspaces.new.name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
          />
          <Field mono readOnly label={t("workspaces.new.slug")} value={workspace.slug} />
        </div>
        <p className="text-caption text-fog">{t("workspaces.edit.slugHint")}</p>
        <RuleField value={rule} onChange={setRule} />
        {error && (
          <p role="alert" className="text-nav text-danger">
            {describeStoreError(error)}
          </p>
        )}
      </form>
    </Modal>
  );
}
