/**
 * The single result contract every quality gate speaks (see docs/adr/0006-local-quality-gates.md).
 * A gate turns tool output into a `GateResult`; the status comes from `decideStatus` and the exit
 * code from `exitCodeFor`, never from a shell shortcut such as `|| true`.
 */

/** `errored` = the gate itself broke (the tool produced nothing usable). It counts as a failure. */
export type GateStatus = "passed" | "failed" | "errored";

export interface GateFinding {
  file: string;
  line: number | null;
  rule: string;
  message: string;
}

export interface GateResult {
  gate: string;
  title: string;
  status: GateStatus;
  /** One line shown in the report (e.g. "0 errors", "212 files checked"). */
  summary: string;
  findings: GateFinding[];
  /** Warnings that never fail the gate (e.g. a moderate advisory). */
  notes: string[];
  /** Command that reruns this gate alone. */
  command: string;
  durationMs: number;
  errorMessage?: string;
}

/** Zero tolerance: any finding fails. There is no report-only mode. */
export function decideStatus(findings: readonly GateFinding[]): "passed" | "failed" {
  return findings.length > 0 ? "failed" : "passed";
}

export function exitCodeFor(statuses: readonly GateStatus[]): 0 | 1 {
  return statuses.every((status) => status === "passed") ? 0 : 1;
}

export function passedOrFailed(
  base: Pick<GateResult, "gate" | "title" | "command">,
  findings: GateFinding[],
  summary: string,
  notes: string[] = [],
): GateResult {
  return {
    ...base,
    status: decideStatus(findings),
    summary,
    findings,
    notes,
    durationMs: 0,
  };
}

export function erroredResult(
  base: Pick<GateResult, "gate" | "title" | "command">,
  errorMessage: string,
): GateResult {
  return {
    ...base,
    status: "errored",
    summary: "the gate could not run",
    findings: [],
    notes: [],
    durationMs: 0,
    errorMessage,
  };
}

const STATUSES: readonly string[] = ["passed", "failed", "errored"];

/** Validates unknown JSON (the cache file) against the contract; `null` if it does not match. */
export function parseGateResult(raw: unknown): GateResult | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const ok =
    typeof r.gate === "string" &&
    typeof r.title === "string" &&
    typeof r.status === "string" &&
    STATUSES.includes(r.status) &&
    typeof r.summary === "string" &&
    Array.isArray(r.findings) &&
    Array.isArray(r.notes) &&
    typeof r.command === "string" &&
    typeof r.durationMs === "number";
  return ok ? (raw as GateResult) : null;
}
