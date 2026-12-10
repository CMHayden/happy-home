import "server-only";
import { eq } from "drizzle-orm";
import {
  getAirconStatuses,
  isAirconConfigured,
} from "@/lib/aircon";
import { buildClimateSuggestions } from "@/lib/aircon/suggestions";
import { addDays, formatWeekdayShort, getTodayDateString } from "@/lib/date";
import { db } from "@/lib/db";
import { chores } from "@/lib/db/schema";
import { choreTitleNeedsGoodWeather } from "@/lib/chore-templates";
import { getWeekForecast } from "@/lib/weather";
import { findNextDryDay, isBadWeather } from "@/lib/weather-utils";

export type SmartUpdate = {
  icon: string;
  headline: string;
  lines: string[];
};

type WeatherMove = {
  title: string;
  fromDate: string;
  toDate: string;
};

type WeatherWarning = {
  title: string;
  date: string;
};

export async function applySmartWeatherUpdates(): Promise<SmartUpdate> {
  const today = getTodayDateString();
  const forecastEnd = addDays(today, 13);
  const forecast = await getWeekForecast(today, forecastEnd);
  const forecastByDate = new Map(forecast.map((day) => [day.date, day]));

  const weatherChores = db
    .select()
    .from(chores)
    .all()
    .filter((chore) => choreTitleNeedsGoodWeather(chore.title));

  const moves: WeatherMove[] = [];
  const warnings: WeatherWarning[] = [];

  for (const chore of weatherChores) {
    if (chore.firstDate < today) continue;

    const scheduled = forecastByDate.get(chore.firstDate);
    if (!scheduled || !isBadWeather(scheduled)) continue;

    const dryDay = findNextDryDay(chore.firstDate, forecast);
    if (dryDay) {
      db.update(chores)
        .set({ firstDate: dryDay })
        .where(eq(chores.id, chore.id))
        .run();
      moves.push({
        title: chore.title,
        fromDate: chore.firstDate,
        toDate: dryDay,
      });
    } else {
      warnings.push({ title: chore.title, date: chore.firstDate });
    }
  }

  const weatherUpdate = buildSmartUpdateMessage(moves, warnings);
  if (weatherUpdate.headline !== "All clear") {
    return weatherUpdate;
  }

  if (isAirconConfigured()) {
    const [
      { getActiveTimers, getRecentFailedTimers },
      { getHistoryDashboard },
      { getScheduleDashboard },
    ] = await Promise.all([
      import("@/lib/aircon/timers"),
      import("@/lib/aircon/history"),
      import("@/lib/aircon/schedule-store"),
    ]);
    const units = await getAirconStatuses();
    const timers = [...getActiveTimers(), ...getRecentFailedTimers()];
    const history = getHistoryDashboard({ range: "24h", unitId: "all" });
    const schedules = getScheduleDashboard();
    const { getAutomationDashboard } = await import(
      "@/lib/aircon/automation-store"
    );
    const automations = getAutomationDashboard();
    const climate = buildClimateSuggestions(units, {
      timers,
      historyInsights: history.insights,
      upcomingSchedule: schedules.next
        ? {
            name: schedules.next.schedule.name,
            intendedAt: schedules.next.intendedAt,
            actionKind: schedules.next.actionKind,
          }
        : null,
      scheduleConflicts: schedules.conflicts.length,
      recentScheduleFailures: schedules.recent.filter(
        (row) => row.status === "failed",
      ).length,
      recentAutomationFailures: automations.recent.filter(
        (row) => row.status === "failed",
      ).length,
      automationHints: automations.automations
        .filter((row) => row.automation.enabled)
        .slice(0, 2)
        .map((row) => ({
          id: `auto-${row.automation.id}`,
          headline: row.automation.name,
          line: row.nextPlanned
            ? `Next action ${new Date(row.nextPlanned).toLocaleTimeString(
                "en-AU",
                {
                  timeZone: "Australia/Perth",
                  hour: "numeric",
                  minute: "2-digit",
                },
              )}`
            : row.statusLabel,
          tone:
            row.automation.triggerType === "adaptive_comfort"
              ? ("comfort" as const)
              : ("info" as const),
        })),
    });
    const top = climate[0];
    if (top) {
      return {
        icon: top.icon,
        headline: top.headline,
        lines: top.lines,
      };
    }
  }

  return weatherUpdate;
}

function buildSmartUpdateMessage(
  moves: WeatherMove[],
  warnings: WeatherWarning[],
): SmartUpdate {
  if (moves.length === 0 && warnings.length === 0) {
    return {
      icon: "✓",
      headline: "All clear",
      lines: ["Everything is on track."],
    };
  }

  const lines: string[] = [];

  for (const move of moves) {
    lines.push(
      `${move.title} moved · ${formatWeekdayShort(move.fromDate)} → ${formatWeekdayShort(move.toDate)}`,
    );
  }

  for (const warning of warnings) {
    lines.push(
      `${warning.title} on ${formatWeekdayShort(warning.date)} — no dry day in forecast yet`,
    );
  }

  const headline =
    moves.length > 0
      ? moves.length === 1
        ? "Rain ahead — chore moved"
        : "Rain ahead — chores moved"
      : "Rain ahead";

  return {
    icon: "🌧️",
    headline,
    lines,
  };
}

export function formatScheduleMovedLabel(fromDate: string, toDate: string) {
  return `Rain · ${formatWeekdayShort(fromDate)} → ${formatWeekdayShort(toDate)}`;
}
