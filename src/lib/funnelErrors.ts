import { t } from "@/lib/i18n";
import type { FunnelError, SaveError } from "@/lib/funnel";

/** The sentence for a typed error of New and Resume. */
export function describeFunnelError(error: FunnelError): string {
  switch (error.kind) {
    case "invalidName":
      return t("errors.funnel.invalidName", { name: error.name });
    case "baseNotFound":
      return t("errors.funnel.baseNotFound");
    case "repoNotOnBase":
      return t("errors.funnel.repoNotOnBase", { current: error.current || "?" });
    case "pullFailed":
      return t("errors.funnel.pullFailed", { reason: error.reason });
    case "branchExists":
      return t("errors.funnel.branchExists");
    case "branchNotFound":
      return t("errors.funnel.branchNotFound");
    case "branchCheckedOut":
      return t("errors.funnel.branchCheckedOut", { path: error.path });
    case "pathExists":
      return t("errors.funnel.pathExists", { path: error.path });
    case "notARepository":
      return t("errors.funnel.notARepository");
    case "needsInitialCommit":
      return t("errors.funnel.needsInitialCommit");
    case "git":
      return t("errors.funnel.git", { message: error.message });
  }
}

/** The sentence for a typed error of Save. */
export function describeSaveError(error: SaveError): string {
  switch (error.kind) {
    case "ignoredFiles":
      return t("errors.save.ignoredFiles", { count: error.paths.length });
    case "notAWorktree":
      return t("errors.save.notAWorktree", { path: error.path });
    case "git":
      return t("errors.funnel.git", { message: error.message });
  }
}
