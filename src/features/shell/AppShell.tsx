import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { PillTag } from "@/components/ui/pill-tag";
import { t } from "@/lib/i18n";
import { Frieze } from "./Frieze";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Temple layout (docs/design-system.md): pediment (top bar), colonnade (workspace rail),
 * frieze (session tiles) above the cella (terminal area), stylobate (status band).
 * Regions are full-bleed tiles; the canvas shows through as a 6px gutter. The colonnade rail is 240px.
 * Deliberate padding deviations from the 25px panel rule: the stylobate is a thin band (py-2) and the
 * cella holds a terminal that needs the room (p-1).
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] gap-1 bg-canvas text-ink">
      <Panel as="header" tone="crimson" className="flex items-center gap-element">
        <h1 className="text-title">{t("app.name")}</h1>
        <PillTag>{t("app.stage")}</PillTag>
        <p className="flex-1 text-lead">{t("shell.pediment.workspace")}</p>
        <ThemeToggle />
      </Panel>

      <div className="grid min-h-0 grid-cols-[240px_minmax(0,1fr)] gap-1">
        <Panel
          as="nav"
          tone="steel"
          aria-label={t("shell.colonnade.label")}
          className="flex flex-col gap-element"
        >
          <h2 className="text-lead uppercase">{t("shell.colonnade.label")}</h2>
          <EmptyState>{t("shell.colonnade.empty")}</EmptyState>
          <Button disabled>{t("shell.colonnade.newSession")}</Button>
        </Panel>

        <div className="flex min-h-0 flex-col gap-1">
          <Frieze />
          <Panel
            as="main"
            tone="terminal"
            flush
            aria-label={t("shell.cella.label")}
            className="min-h-0 flex-1 p-1"
          >
            {children}
          </Panel>
        </div>
      </div>

      <Panel as="footer" tone="gold" className="py-2">
        <p className="text-body">{t("shell.stylobate.status")}</p>
      </Panel>
    </div>
  );
}
