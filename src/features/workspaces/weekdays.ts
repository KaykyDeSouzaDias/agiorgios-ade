import { currentLocale, t } from "@/lib/i18n";

export const DAYS = 7;

/** Short weekday names (in the active language) for the last seven days, ending with "Today". */
export function lastDayLabels(today: Date): string[] {
  const format = new Intl.DateTimeFormat(currentLocale(), { weekday: "short" });
  return Array.from({ length: DAYS }, (_, i) => {
    if (i === DAYS - 1) return t("workspaces.chart.today");
    const day = new Date(today);
    day.setDate(today.getDate() - (DAYS - 1 - i));
    const name = format.format(day).replace(".", "");
    return name.charAt(0).toUpperCase() + name.slice(1);
  });
}
