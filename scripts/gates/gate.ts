import type { GateResult } from "./result.ts";

export type Profile = "quick" | "full";

export interface GateDef {
  id: string;
  title: string;
  /** Command that reruns the gate alone. */
  command: string;
  /** Runs in the `quick` profile (every `git push`); the rest only in `full`. */
  quick: boolean;
  /** False when the result depends on more than file contents (git history, advisory databases). */
  cacheable: boolean;
  run(profile: Profile): GateResult;
}

/** Fields shared by a gate's result, used to build passed/failed/errored results. */
export const baseOf = (gate: Pick<GateDef, "id" | "title" | "command">) => ({
  gate: gate.id,
  title: gate.title,
  command: gate.command,
});
