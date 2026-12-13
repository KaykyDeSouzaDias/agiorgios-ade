import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Field } from "@/components/ui/field";
import { t } from "@/lib/i18n";

/** A repo preset while the workspace form is open; the command is text until it is saved. */
export interface PresetDraft {
  name: string;
  path: string;
  preparationCommand: string;
}

interface PresetEditorProps {
  preset: PresetDraft;
  onChange: (preset: PresetDraft) => void;
  onRemove: () => void;
}

/** One repo of the workspace: its name, path and the optional preparation command. */
export function PresetEditor({ preset, onChange, onRemove }: PresetEditorProps) {
  return (
    <div className="flex flex-col gap-1 rounded-card border border-edge bg-canvas p-2">
      <div className="flex items-center justify-between gap-1">
        <div className="flex min-w-0 items-center gap-1">
          <span className="text-nav">{preset.name}</span>
          <span className="truncate text-mono text-fog">{preset.path}</span>
        </div>
        <Tooltip content={t("workspaces.new.removePreset", { name: preset.name })}>
          <Button
            variant="chrome"
            aria-label={t("workspaces.new.removePreset", { name: preset.name })}
            onClick={onRemove}
          >
            <Trash2 aria-hidden="true" size={16} />
          </Button>
        </Tooltip>
      </div>
      <Field
        mono
        label={t("workspaces.new.prep")}
        value={preset.preparationCommand}
        onChange={(event) => onChange({ ...preset, preparationCommand: event.target.value })}
      />
    </div>
  );
}
