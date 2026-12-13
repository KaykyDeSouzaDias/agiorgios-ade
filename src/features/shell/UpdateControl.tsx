import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { t } from "@/lib/i18n";
import { checkForUpdate, type AvailableUpdate } from "@/lib/updater";

type State =
  | { phase: "idle" }
  | { phase: "checking" }
  | { phase: "current" }
  | { phase: "available"; update: AvailableUpdate }
  | { phase: "installing"; update: AvailableUpdate }
  | { phase: "error" };

/**
 * Status bar control for updates. Nothing is checked until the user clicks: the app makes no network
 * call on its own (ADR 0016). Installing closes the app and its terminals, so it asks first.
 */
export function UpdateControl() {
  const [state, setState] = useState<State>({ phase: "idle" });

  async function check() {
    setState({ phase: "checking" });
    try {
      const update = await checkForUpdate();
      setState(update ? { phase: "available", update } : { phase: "current" });
    } catch {
      setState({ phase: "error" });
    }
  }

  async function install(update: AvailableUpdate) {
    setState({ phase: "installing", update });
    try {
      await update.install();
    } catch {
      setState({ phase: "error" });
    }
  }

  const message =
    state.phase === "current"
      ? t("shell.update.current")
      : state.phase === "error"
        ? t("shell.update.error")
        : null;
  const dialog = state.phase === "available" || state.phase === "installing" ? state : null;
  const installing = state.phase === "installing";

  return (
    <>
      {message && (
        <span role="status" className="text-caption text-fog">
          {message}
        </span>
      )}
      <Button
        variant="ghost"
        className="h-3 px-1 text-caption"
        loading={state.phase === "checking"}
        onClick={() => void check()}
      >
        {t("shell.update.check")}
      </Button>
      {dialog && (
        <Modal
          variant="alert"
          title={t("shell.update.title", { version: dialog.update.version })}
          description={t("shell.update.warning")}
          onClose={() => setState({ phase: "idle" })}
          footer={
            <>
              <Button
                variant="secondary"
                disabled={installing}
                onClick={() => setState({ phase: "idle" })}
              >
                {t("ui.cancel")}
              </Button>
              <Button
                variant="brand"
                loading={installing}
                onClick={() => void install(dialog.update)}
              >
                {t("shell.update.install")}
              </Button>
            </>
          }
        >
          {dialog.update.notes && (
            <p className="max-h-20 overflow-y-auto whitespace-pre-line text-nav text-fog">
              {dialog.update.notes}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
