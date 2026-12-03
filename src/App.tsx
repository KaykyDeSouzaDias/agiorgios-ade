import { cn } from "@/lib/utils";
import { TerminalPane } from "@/features/terminals/TerminalPane";

/** Skeleton shell: one real terminal. Sessions, workspaces and the diff panel come next. */
export default function App() {
  return (
    <main className={cn("flex h-full flex-col")}>
      <header className="flex h-10 items-center border-b border-border px-4 text-sm font-medium">
        Agiorgios
      </header>
      <section className="min-h-0 flex-1 p-2">
        <TerminalPane />
      </section>
    </main>
  );
}
