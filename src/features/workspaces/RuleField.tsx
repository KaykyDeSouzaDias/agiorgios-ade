import { t } from "@/lib/i18n";
import type { Workspace } from "@/lib/store";
import { cn } from "@/lib/utils";

type Rule = Workspace["rule"];
const RULES: readonly Rule[] = ["careful", "free"];

interface RuleFieldProps {
  value: Rule;
  onChange: (rule: Rule) => void;
}

/** The workspace rule for agents, as two radio cards: Cuidadoso (no agent push) and Livre. */
export function RuleField({ value, onChange }: RuleFieldProps) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-0.5 text-nav">{t("workspaces.new.rule")}</legend>
      <div className="grid grid-cols-2 gap-1">
        {RULES.map((rule) => (
          <label
            key={rule}
            className={cn(
              "flex cursor-pointer items-center gap-1.5 rounded-card border bg-canvas p-2",
              value === rule ? "border-primary" : "border-edge",
            )}
          >
            <input
              type="radio"
              name="workspace-rule"
              value={rule}
              checked={value === rule}
              onChange={() => onChange(rule)}
              className="accent-primary"
            />
            <span className="flex flex-col">
              <span className="text-nav">{t(`workspaces.rule.${rule}`)}</span>
              <span className="text-caption text-fog">{t(`workspaces.rule.${rule}Hint`)}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
