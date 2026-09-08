import type { ChoreRepeat } from "@/lib/db/schema";
import { daysBetween } from "@/lib/date";

export function isChoreDueOnDate(
  chore: { repeat: ChoreRepeat; firstDate: string },
  date: string,
) {
  if (date < chore.firstDate) return false;

  const elapsedDays = daysBetween(chore.firstDate, date);

  switch (chore.repeat) {
    case "none":
      return date === chore.firstDate;
    case "daily":
      return true;
    case "weekly":
      return elapsedDays % 7 === 0;
    case "biweekly":
      return elapsedDays % 14 === 0;
    case "monthly": {
      const firstDay = Number(chore.firstDate.slice(8, 10));
      const day = Number(date.slice(8, 10));
      return day === firstDay;
    }
  }
}
