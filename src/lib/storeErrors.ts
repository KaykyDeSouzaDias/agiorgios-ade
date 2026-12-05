import { t } from "@/lib/i18n";
import type { StoreError } from "@/lib/store";

/** The pt-BR sentence for a typed store error. */
export function describeStoreError(error: StoreError): string {
  switch (error.kind) {
    case "io":
      return t("errors.io", { message: error.message });
    case "corrupt":
      return t("errors.corrupt", { backupPath: error.backupPath });
    case "unsupportedVersion":
      return t("errors.unsupportedVersion", { found: error.found });
    case "notFound":
      return t("errors.notFound", { entity: error.entity });
    case "validation":
      return t("errors.validation", { field: error.field, message: error.message });
    case "branchTaken":
      return t("errors.branchTaken");
    case "workspaceNotEmpty":
      return t("errors.workspaceNotEmpty", { sessionCount: error.sessionCount });
  }
}
