import type { ReactNode } from "react";
import { Divider } from "./divider";

/** Empty state: a meander over a short sentence. No illustrations. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-element">
      <Divider />
      <p className="text-lead">{children}</p>
    </div>
  );
}
