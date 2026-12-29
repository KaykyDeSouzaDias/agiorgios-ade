import { t } from "@/lib/i18n";
import type { IgnoredChoice } from "./newSessionHooks";

/** Which git-ignored files of the repo to copy into the new worktree; nothing when it has none. */
export function IgnoredFilesField({ files, failed, selected, toggle }: IgnoredChoice) {
  if (failed) {
    return (
      <p role="alert" className="text-caption text-danger">
        {t("sessions.new.ignoredFailed")}
      </p>
    );
  }
  if (!files?.length) return null;
  return (
    <fieldset className="flex flex-col gap-0.5">
      <legend className="mb-0.5 text-nav">{t("sessions.new.ignored")}</legend>
      <p className="text-caption text-fog">{t("sessions.new.ignoredHint")}</p>
      <div className="flex max-h-20 flex-col gap-0.5 overflow-y-auto rounded-card border border-edge bg-canvas p-1">
        {files.map((path) => (
          <label key={path} className="flex items-center gap-1 text-mono">
            <input
              type="checkbox"
              checked={selected.includes(path)}
              onChange={() => toggle(path)}
              className="accent-primary"
            />
            <span className="truncate" title={path}>
              {path}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
