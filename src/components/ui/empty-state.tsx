import type { ReactNode } from "react";

/** Empty state: one short, quiet sentence. No illustrations. */
export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-nav text-fog">{children}</p>;
}
