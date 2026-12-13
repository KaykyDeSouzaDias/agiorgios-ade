import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { t } from "@/lib/i18n";
import type { BranchList } from "@/lib/funnel";
import { cn } from "@/lib/utils";
import type { BranchMode } from "./newSessionRules";

const MODES: readonly BranchMode[] = ["new", "existing"];

interface BranchFieldsProps {
  mode: BranchMode;
  onMode: (mode: BranchMode) => void;
  base: string;
  onBase: (base: string) => void;
  branch: string;
  onBranch: (branch: string) => void;
  /** Null while loading or when the folder is not a repo. */
  branches: BranchList | null;
  problem: string | null;
}

/** New branch (typed) or existing branch (picked), plus the base the repo folder is on. */
export function BranchFields(props: BranchFieldsProps) {
  const { mode, onMode, base, onBase, branch, onBranch, branches, problem } = props;
  const names = branches?.branches ?? [];
  return (
    <div className="flex flex-col gap-1.5">
      <fieldset className="flex flex-col gap-0.5">
        <legend className="mb-0.5 text-nav">{t("sessions.new.mode")}</legend>
        <div className="grid grid-cols-2 gap-1">
          {MODES.map((m) => (
            <label
              key={m}
              className={cn(
                "flex cursor-pointer items-center gap-1 rounded-card border bg-canvas px-1.5 py-1 text-nav",
                mode === m ? "border-primary" : "border-edge",
              )}
            >
              <input
                type="radio"
                name="session-mode"
                checked={mode === m}
                onChange={() => onMode(m)}
                className="accent-primary"
              />
              {t(m === "new" ? "sessions.new.modeNew" : "sessions.new.modeExisting")}
            </label>
          ))}
        </div>
      </fieldset>

      <Select
        mono
        label={t("sessions.new.base")}
        value={base}
        disabled={names.length === 0}
        onValueChange={onBase}
        options={names.map((name) => ({ value: name, label: name }))}
      />
      <p className="text-caption text-fog">{t("sessions.new.baseHint")}</p>

      {mode === "new" ? (
        <Field
          mono
          invalid={problem !== null}
          label={t("sessions.new.branch")}
          placeholder="feat/rate-limit"
          value={branch}
          onChange={(event) => onBranch(event.target.value)}
        />
      ) : (
        <Select
          mono
          label={t("sessions.new.branchExisting")}
          value={branch}
          onValueChange={onBranch}
          placeholder={t("sessions.new.branchPick")}
          options={names.map((name) => ({ value: name, label: name }))}
        />
      )}
      {problem && (
        <p role="alert" className="text-caption text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}
