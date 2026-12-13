import { cn } from "@/lib/utils";

/**
 * Shared by Input, Textarea and the Select trigger. Explicit transitions only (border and ring):
 * `transition-all` with a forms-plugin ring flashes blue on blur. Rest `edge-strong`, hover `ash`,
 * focus or open `primary` with a 3px ring, error `danger`. `data-field` drops the global focus outline.
 */
const base =
  "w-full rounded-input border bg-canvas px-1.5 text-ink transition-[border-color,box-shadow] duration-[140ms] ease-out placeholder:text-fog read-only:text-fog disabled:cursor-not-allowed disabled:opacity-50";

function stateClasses(invalid: boolean | undefined) {
  return invalid
    ? "border-danger shadow-[0_0_0_3px_rgba(239,68,68,0.22)]"
    : "border-edge-strong shadow-[0_0_0_0_rgba(193,18,31,0)] hover:border-ash focus:border-primary focus:shadow-[0_0_0_3px_rgba(193,18,31,0.30)]";
}

export function fieldClasses(invalid: boolean | undefined) {
  return cn(base, stateClasses(invalid));
}
