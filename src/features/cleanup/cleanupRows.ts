import { diffChangedFiles } from "@/lib/diff";
import { currentLocale } from "@/lib/i18n";
import { sessionHealth, sessionIgnoredFiles, type SessionHealth } from "@/lib/funnel";
import { worktreePath, type Session } from "@/lib/store";

/** A row is pre-selected when its folder is clean, its branch is pushed and it has been idle this long. */
const IDLE_DAYS_TO_SUGGEST = 3;

export interface CleanupRow {
  session: Session;
  worktree: string;
  health: SessionHealth;
  /** Uncommitted files: they become the WIP commit. 0 when clean. */
  changed: number;
  /** Git-ignored files and folders that go with the folder. */
  ignored: string[];
}

/** Clean, pushed and idle long enough: nothing to lose and nobody is working on it. */
export function suggested(row: CleanupRow): boolean {
  const { dirty, pushed, daysIdle } = row.health;
  return !dirty && pushed && daysIdle >= IDLE_DAYS_TO_SUGGEST;
}

export function bytesToFree(rows: CleanupRow[]): number {
  return rows.reduce((sum, row) => sum + row.health.sizeBytes, 0);
}

/** "540 MB", "1.2 GB" (decimal mark of the active language); below one MB it says "< 1 MB". */
export function formatSize(bytes: number): string {
  const mb = bytes / 1_048_576;
  if (mb >= 1024)
    return `${new Intl.NumberFormat(currentLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(mb / 1024)} GB`;
  return mb < 1 ? "< 1 MB" : `${Math.round(mb)} MB`;
}

async function readRow(session: Session): Promise<CleanupRow | null> {
  try {
    const worktree = await worktreePath(session.id);
    const health = await sessionHealth({
      repo: session.repo,
      worktree,
      branch: session.branch,
      nowUnix: Math.floor(Date.now() / 1000),
    });
    if (!health.worktreeExists) return null;
    const [changed, ignored] = await Promise.all([
      health.dirty ? diffChangedFiles(worktree).then((files) => files.length) : 0,
      sessionIgnoredFiles(worktree),
    ]);
    return { session, worktree, health, changed, ignored };
  } catch {
    // A folder git cannot read is not offered: cleaning it blind is not this dialog's job.
    return null;
  }
}

/** What each active session's folder costs and risks, read from git (nothing is fetched or changed). */
export async function loadCleanupRows(sessions: Session[]): Promise<CleanupRow[]> {
  const rows = await Promise.all(
    sessions.filter((s) => s.status === "active").map((s) => readRow(s)),
  );
  return rows.filter((row): row is CleanupRow => row !== null);
}
