import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { pickFolder } from "@/lib/dialog";
import { t } from "@/lib/i18n";
import type { NewWorkspace } from "@/lib/store";
import { describeStoreError } from "@/lib/storeErrors";
import { RuleField } from "./RuleField";
import { PresetEditor, type PresetDraft } from "./PresetEditor";
import { folderName, slugPreview } from "./slug";
import { useWorkspacesStore } from "./workspaces.store";

type Rule = NewWorkspace["rule"];

interface NewWorkspaceModalProps {
  onClose: () => void;
}

/** Create a workspace: a name (the slug follows it), the agent rule and the repos it owns. */
export function NewWorkspaceModal({ onClose }: NewWorkspaceModalProps) {
  const add = useWorkspacesStore((s) => s.add);
  const error = useWorkspacesStore((s) => s.error);
  const clearError = useWorkspacesStore((s) => s.clearError);
  const [name, setName] = useState("");
  const [rule, setRule] = useState<Rule>("careful");
  const [presets, setPresets] = useState<PresetDraft[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => clearError, [clearError]);

  async function addFolder() {
    const path = await pickFolder(t("workspaces.new.pickTitle"));
    if (!path || presets.some((p) => p.path === path)) return;
    setPresets((all) => [...all, { name: folderName(path), path, preparationCommand: "" }]);
  }

  async function submit() {
    setBusy(true);
    const created = await add({
      name,
      rule,
      presets: presets.map(({ preparationCommand, ...rest }) => ({
        ...rest,
        ...(preparationCommand.trim() ? { preparationCommand } : {}),
      })),
    });
    setBusy(false);
    if (created) onClose();
  }

  return (
    <Modal
      title={t("workspaces.new.title")}
      description={t("workspaces.new.description")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("ui.cancel")}
          </Button>
          <Button disabled={busy || name.trim() === ""} onClick={() => void submit()}>
            {busy ? t("workspaces.new.submitting") : t("workspaces.new.submit")}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && name.trim() !== "") void submit();
        }}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_200px] gap-1">
          <Field
            label={t("workspaces.new.name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
          />
          <Field mono readOnly label={t("workspaces.new.slug")} value={slugPreview(name)} />
        </div>

        <RuleField value={rule} onChange={setRule} />

        <section className="flex flex-col gap-1 border-t border-edge pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-nav">{t("workspaces.new.presets")}</h2>
            <Button variant="secondary" onClick={() => void addFolder()}>
              {t("workspaces.new.addFolder")}
            </Button>
          </div>
          {presets.length === 0 && (
            <p className="text-caption text-fog">{t("workspaces.new.noPresets")}</p>
          )}
          {presets.map((preset, index) => (
            <PresetEditor
              key={preset.path}
              preset={preset}
              onChange={(next) => setPresets((all) => all.map((p, i) => (i === index ? next : p)))}
              onRemove={() => setPresets((all) => all.filter((_, i) => i !== index))}
            />
          ))}
        </section>

        {error && (
          <p role="alert" className="text-nav text-danger">
            {describeStoreError(error)}
          </p>
        )}
      </form>
    </Modal>
  );
}
