import { t } from "@/lib/i18n";
import { DAYS, lastDayLabels } from "./weekdays";

const LEFT = 36;
const RIGHT = 624;
const BASE = 175;
const STEP = (RIGHT - LEFT) / DAYS;
const GRID = [
  { y: 20, label: "6" },
  { y: 65, label: "4" },
  { y: 110, label: "2" },
  { y: 155, label: "" },
];

/**
 * Sessions per day over the last week, split by agent. There is no activity record yet (see the
 * "real data" issue), so it draws the axes and an empty baseline, not made-up bars.
 */
export function ActivityChart({ today = new Date() }: { today?: Date }) {
  const labels = lastDayLabels(today);
  return (
    <svg
      viewBox="0 0 640 210"
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label={t("workspaces.chart.label")}
    >
      {GRID.map(({ y, label }) => (
        <g key={y}>
          <line x1={LEFT} y1={y} x2={RIGHT} y2={y} className="stroke-edge" strokeWidth={1} />
          {label && (
            <text x={24} y={y + 4} textAnchor="end" className="fill-fog font-mono text-[11px]">
              {label}
            </text>
          )}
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
            <rect x={center - 24} y={BASE - 4} width={22} height={4} rx={2} className="fill-edge" />
            <rect x={center + 2} y={BASE - 4} width={22} height={4} rx={2} className="fill-edge" />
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
