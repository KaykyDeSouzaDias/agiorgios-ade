import { t } from "@/lib/i18n";
import type { FunnelError } from "@/lib/funnel";

/** The pt-BR sentence for a typed error of New and Resume. */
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
    case "git":
      return t("errors.funnel.git", { message: error.message });
  }
}
