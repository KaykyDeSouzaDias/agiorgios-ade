import { AppShell } from "@/features/shell/AppShell";
import { TerminalPane } from "@/features/terminals/TerminalPane";

/** Skeleton: the temple shell around one real terminal. Sessions and workspaces come next. */
export default function App() {
  return (
    <AppShell>
      <TerminalPane />
    </AppShell>
  );
}
