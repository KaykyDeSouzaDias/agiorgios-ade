import { t } from "@/lib/i18n";
import type { Pane } from "./terminals.store";

/** "Claude Code", or "Shell (Worktree)" / "Shell (Repositório)" for every plain terminal. */
export function paneTitle(pane: Pane): string {
  if (pane.kind === "claude") return t("sessions.page.claude");
  const place = pane.place === "repo" ? "repo" : "worktree";
  return t("sessions.page.shell", { place: t(`sessions.page.place.${place}`) });
}
