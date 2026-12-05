import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { pickFolder } from "@/lib/dialog";
import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";

interface RepoFieldProps {
  presets: Workspace["presets"];
  value: string;
  onChange: (repo: string) => void;
  savePreset: boolean;
  onSavePreset: (save: boolean) => void;
}

/** The repo of the session: one of the workspace presets, or another folder (optionally saved). */
export function RepoField({ presets, value, onChange, savePreset, onSavePreset }: RepoFieldProps) {
  const isPreset = presets.some((p) => p.path === value);

  async function other() {
    const path = await pickFolder(t("sessions.new.pickTitle"));
    if (path) onChange(path);
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-1">
        <SelectField
          mono
          label={t("sessions.new.repo")}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{t("sessions.new.repoNone")}</option>
          {presets.map((p) => (
            <option key={p.path} value={p.path}>
              {p.name} · {p.path}
            </option>
          ))}
          {value !== "" && !isPreset && <option value={value}>{value}</option>}
        </SelectField>
        <Button variant="secondary" onClick={() => void other()}>
          {t("sessions.new.otherFolder")}
        </Button>
      </div>
      {value !== "" && !isPreset && (
        <label className="flex items-center gap-1 text-caption text-fog">
          <input
            type="checkbox"
            checked={savePreset}
            onChange={(event) => onSavePreset(event.target.checked)}
            className="accent-primary"
          />
          {t("sessions.new.saveAsPreset")}
        </label>
      )}
    </div>
  );
}
