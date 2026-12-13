import "server-only";
import { asc } from "drizzle-orm";
import { getActivitiesForDate } from "@/lib/activities";
import { isChoreDueOnDate } from "@/lib/chore-schedule";
import {
  addDays,
  formatDayOfMonth,
  formatMonthYear,
  formatWeekdayShort,
  getTodayDateString,
  getWeekRangeForDate,
} from "@/lib/date";
import { db } from "@/lib/db";
import { choreCompletions, chores } from "@/lib/db/schema";
import { getEventsForDate } from "@/lib/events";
import type { DailyForecast } from "@/lib/weather";
import { getWeekForecast } from "@/lib/weather";

import type { CalendarDay, CalendarDaysResult } from "@/lib/calendar-types";

export type { CalendarChore, CalendarDay, CalendarDaysResult } from "@/lib/calendar-types";

function weatherForDate(
  date: string,
  forecast: DailyForecast[],
): CalendarDay["weather"] {
  const day = forecast.find((entry) => entry.date === date);
  if (!day) return null;
  return {
    temperature: day.temperature,
    icon: day.icon,
    precipitationProbability: day.precipitationProbability,
  };
}

async function buildCalendarDays(
  dates: string[],
  currentUsername: string,
): Promise<CalendarDay[]> {
  const today = getTodayDateString();
  const rangeStart = dates[0]!;
  const rangeEnd = dates[dates.length - 1]!;

  const allChores = db
    .select()
    .from(chores)
    .orderBy(asc(chores.sortOrder), asc(chores.title))
    .all();

  const completions = db.select().from(choreCompletions).all();
  const completionKeys = new Set(
    completions.map((entry) => `${entry.choreId}:${entry.completedDate}`),
  );

  const forecast = await getWeekForecast(rangeStart, rangeEnd);

  return dates.map((date) => {
    const dueChores = allChores.filter((chore) => isChoreDueOnDate(chore, date));

    return {
      date,
      label: `${formatWeekdayShort(date)} ${formatDayOfMonth(date)}`,
      isToday: date === today,
      weather: weatherForDate(date, forecast),
      chores: dueChores.map((chore) => ({
        id: chore.id,
        title: chore.title,
        username: chore.username,
        completed: completionKeys.has(`${chore.id}:${date}`),
        canToggle: chore.username === currentUsername,
      })),
      events: getEventsForDate(date).map((event) => ({
        id: event.id,
        title: event.title,
        time: event.time,
      })),
      activities: getActivitiesForDate(date).map((activity) => ({
        id: activity.id,
        title: activity.title,
        time: activity.time,
        icon: activity.icon,
      })),
    };
  });
}

export async function getCalendarDays(
  anchorDate: string,
  currentUsername: string,
  dayCount = 14,
): Promise<CalendarDaysResult> {
  const { weekStart } = getWeekRangeForDate(anchorDate);
  const dates = Array.from({ length: dayCount }, (_, index) =>
    addDays(weekStart, index),
  );
  const days = await buildCalendarDays(dates, currentUsername);

  return {
    weekStart,
    weekEnd: dates[dates.length - 1]!,
    monthLabel: formatMonthYear(anchorDate).toUpperCase(),
    days,
  };
}

/** Inclusive range from startDate for dayCount days (no week snap). */
export async function getCalendarDayRange(
  startDate: string,
  currentUsername: string,
  dayCount: number,
): Promise<CalendarDaysResult> {
  const dates = Array.from({ length: dayCount }, (_, index) =>
    addDays(startDate, index),
  );
  const days = await buildCalendarDays(dates, currentUsername);
  const endDate = dates[dates.length - 1]!;

  return {
    weekStart: startDate,
    weekEnd: endDate,
    monthLabel: formatMonthYear(startDate).toUpperCase(),
    days,
  };
}

/** @deprecated Use getCalendarDays — kept for any legacy callers */
export type CalendarWeek = CalendarDaysResult;

export async function getCalendarWeek(
  anchorDate: string,
  currentUsername: string,
): Promise<CalendarDaysResult> {
  const { weekStart } = getWeekRangeForDate(anchorDate);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const days = await buildCalendarDays(dates, currentUsername);

  return {
    weekStart,
    weekEnd: dates[6]!,
    monthLabel: formatMonthYear(anchorDate).toUpperCase(),
    days,
  };
}

export function getAdjacentWeekStart(weekStart: string, direction: -1 | 1) {
  return addDays(weekStart, direction * 7);
}
