import { t } from "@/lib/i18n";

export const DAYS = 7;

/** Short pt-BR weekday names for the last seven days, ending with "Hoje". */
export function lastDayLabels(today: Date): string[] {
  const format = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
  return Array.from({ length: DAYS }, (_, i) => {
    if (i === DAYS - 1) return t("workspaces.chart.today");
    const day = new Date(today);
    day.setDate(today.getDate() - (DAYS - 1 - i));
    const name = format.format(day).replace(".", "");
    return name.charAt(0).toUpperCase() + name.slice(1);
  });
}
