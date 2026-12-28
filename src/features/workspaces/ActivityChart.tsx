import type { DayActivity } from "@/features/insights/activitySummary";
import { t } from "@/lib/i18n";
import { DAYS, lastDayLabels } from "./weekdays";

const LEFT = 36;
const RIGHT = 624;
const TOP = 20;
const BASE = 175;
const STEP = (RIGHT - LEFT) / DAYS;

/** The scale's top: a multiple of three, so the two lines between it and zero are whole numbers. */
function ceiling(days: DayActivity[]): number {
  const most = Math.max(0, ...days.flatMap((d) => [d.claude, d.shell]));
  return Math.max(6, Math.ceil(most / 3) * 3);
}

const height = (count: number, top: number) => (count / top) * (BASE - TOP);

function Bar({ x, count, top, kind }: BarProps) {
  // An empty day keeps a sliver on the baseline, so the chart reads as seven days.
  const size = Math.max(4, height(count, top));
  return (
    <rect
      x={x}
      y={BASE - size}
      width={22}
      height={size}
      rx={2}
      className={count === 0 ? "fill-edge" : kind === "claude" ? "fill-signal" : "fill-paper"}
    >
      <title>{`${t(kind === "claude" ? "workspaces.chart.claude" : "workspaces.chart.others")}: ${count}`}</title>
    </rect>
  );
}

interface BarProps {
  x: number;
  count: number;
  top: number;
  kind: "claude" | "shell";
}

/**
 * Sessions per day over the last week: the ones where Claude Code worked and the ones that ran long
 * shell commands. Without `days` (still loading) it draws the axes and an empty baseline.
 */
export function ActivityChart({
  days = [],
  today = new Date(),
}: {
  days?: DayActivity[] | undefined;
  today?: Date;
}) {
  const labels = lastDayLabels(today);
  const top = ceiling(days);
  return (
    <svg
      viewBox="0 0 640 210"
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label={t("workspaces.chart.label")}
    >
      {[top, (top / 3) * 2, top / 3].map((value) => (
        <g key={value}>
          <line
            x1={LEFT}
            y1={BASE - height(value, top)}
            x2={RIGHT}
            y2={BASE - height(value, top)}
            className="stroke-edge"
            strokeWidth={1}
          />
          <text
            x={24}
            y={BASE - height(value, top) + 4}
            textAnchor="end"
            className="fill-fog font-mono text-[11px]"
          >
            {value}
          </text>
        </g>
      ))}
      <line
        x1={LEFT}
        y1={BASE}
        x2={RIGHT}
        y2={BASE}
        className="stroke-edge-strong"
        strokeWidth={1}
      />
      <text x={24} y={BASE + 4} textAnchor="end" className="fill-fog font-mono text-[11px]">
        0
      </text>
      {labels.map((label, i) => {
        const center = LEFT + STEP * i + STEP / 2;
        return (
          <g key={`${label}-${i}`}>
            <Bar x={center - 24} count={days[i]?.claude ?? 0} top={top} kind="claude" />
            <Bar x={center + 2} count={days[i]?.shell ?? 0} top={top} kind="shell" />
            <text
              x={center}
              y={196}
              textAnchor="middle"
              className={i === DAYS - 1 ? "fill-ink text-[12px]" : "fill-fog text-[12px]"}
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
