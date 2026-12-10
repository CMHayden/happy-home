import "server-only";
import { getTonightActivities } from "@/lib/activities";
import { getActivityIdeas } from "@/lib/activity-ideas";
import { getCalendarDays } from "@/lib/calendar";
import { getTodayChores } from "@/lib/chores";
import {
  addDays,
  formatDayOfMonth,
  formatMonthYear,
  formatWeekdayFull,
  formatWeekdayName,
  getNextSaturday,
  getTodayDateString,
  getTomorrowDateString,
} from "@/lib/date";
import { getUsernames } from "@/lib/users";
import type {
  WallGardenTask,
  WallpageData,
  WallScheduleItem,
  WallSchedulePanel,
  WallUpNextItem,
} from "@/lib/wallpage-types";
import type { CalendarDay } from "@/lib/calendar-types";
import { applySmartWeatherUpdates } from "@/lib/smart-update";
import { getWeatherForBullCreek, getWeekForecast } from "@/lib/weather";
import {
  getAverageIndoorTemp,
  getFreshIndoorTemps,
  isAirconConfigured,
} from "@/lib/aircon";
import { getHouseholdXpProgress } from "@/lib/progress";
import { getArchivedWeekCount } from "@/lib/weekly-points";

export type { WallpageData, WallUpNextItem } from "@/lib/wallpage-types";

function isOutdoorChore(title: string) {
  return /mow|lawn|garden|water|plant/i.test(title);
}

function getPerthWeekday(dateStr: string) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Australia/Perth",
    weekday: "short",
  }).format(new Date(`${dateStr}T12:00:00`));

  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return map[weekday] ?? 0;
}

function dayHasContent(day: CalendarDay) {
  return day.chores.length + day.events.length + day.activities.length > 0;
}

function buildItemsForDay(
  day: CalendarDay,
  outdoorTitles: Set<string>,
): WallScheduleItem[] {
  const items: WallScheduleItem[] = [];

  for (const chore of day.chores) {
    const kind = isOutdoorChore(chore.title) ? "outdoor" : "chore";
    items.push({
      id: `chore-${day.date}-${chore.id}`,
      title: chore.title,
      time: null,
      kind,
      subtitle: chore.username.charAt(0).toUpperCase() + chore.username.slice(1),
    });
  }

  for (const event of day.events) {
    items.push({
      id: `event-${event.id}`,
      title: event.title,
      time: event.time,
      kind: "event",
    });
  }

  for (const activity of day.activities) {
    items.push({
      id: `activity-${activity.id}`,
      title: activity.title,
      time: activity.time,
      kind: outdoorTitles.has(activity.title.toLowerCase()) ? "outdoor" : "activity",
    });
  }

  return items;
}

function buildWeekSchedulePanels(
  today: string,
  weekDays: CalendarDay[],
  outdoorTitles: Set<string>,
): WallSchedulePanel[] {
  const tomorrow = getTomorrowDateString();
  const panels: WallSchedulePanel[] = [];

  const todayDay = weekDays.find((day) => day.date === today);
  if (todayDay && dayHasContent(todayDay)) {
    panels.push({
      id: "today",
      title: `Today · ${todayDay.label}`,
      items: buildItemsForDay(todayDay, outdoorTitles),
    });
  }

  const tomorrowDay = weekDays.find((day) => day.date === tomorrow);
  if (tomorrowDay && dayHasContent(tomorrowDay)) {
    panels.push({
      id: "tomorrow",
      title: `Tomorrow · ${tomorrowDay.label}`,
      items: buildItemsForDay(tomorrowDay, outdoorTitles),
    });
  }

  for (const day of weekDays) {
    if (day.date === today || day.date === tomorrow) continue;
    const weekday = getPerthWeekday(day.date);
    if (weekday === 0 || weekday === 6) continue;
    if (!dayHasContent(day)) continue;

    panels.push({
      id: day.date,
      title: formatWeekdayName(day.date).toUpperCase(),
      items: buildItemsForDay(day, outdoorTitles),
    });
  }

  const weekendItems = weekDays
    .filter((day) => {
      const weekday = getPerthWeekday(day.date);
      return (weekday === 0 || weekday === 6) && day.date !== today && day.date !== tomorrow;
    })
    .flatMap((day) => buildItemsForDay(day, outdoorTitles));

  if (weekendItems.length > 0) {
    panels.push({
      id: "weekend",
      title: "Weekend",
      items: weekendItems,
    });
  }

  return panels.slice(0, 4);
}

function buildGardenTasks(weekDays: CalendarDay[]): WallGardenTask[] {
  return weekDays
    .flatMap((day) =>
      day.chores
        .filter((chore) => isOutdoorChore(chore.title))
        .map((chore) => ({
          id: chore.id,
          title: chore.title,
          dayLabel: day.label.split(" ")[0] ?? day.label,
        })),
    )
    .slice(0, 4);
}

function buildUpNext(today: string, weekDays: CalendarDay[]): WallUpNextItem[] {
  const items: WallUpNextItem[] = [];

  for (const day of weekDays) {
    if (day.date <= today) continue;

    for (const chore of day.chores) {
      items.push({
        id: `chore-${day.date}-${chore.id}`,
        date: day.date,
        dayLabel: day.label,
        title: chore.title,
        time: null,
        kind: "chore",
      });
    }
    for (const event of day.events) {
      items.push({
        id: `event-${event.id}`,
        date: day.date,
        dayLabel: day.label,
        title: event.title,
        time: event.time,
        kind: "event",
      });
    }
    for (const activity of day.activities) {
      items.push({
        id: `activity-${activity.id}`,
        date: day.date,
        dayLabel: day.label,
        title: activity.title,
        time: activity.time,
        kind: "activity",
      });
    }
  }

  return items
    .sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return (a.time ?? "").localeCompare(b.time ?? "");
    })
    .slice(0, 6);
}

export async function getWallpageData(): Promise<WallpageData> {
  const today = getTodayDateString();
  const saturday = getNextSaturday(today);
  const usernames = getUsernames();
  const primaryUser = usernames[0] ?? "household";

  const smartUpdate = await applySmartWeatherUpdates();

  const [
    weather,
    weekCalendar,
    tonightActivities,
    ideas,
    householdXp,
    archivedWeekCount,
    weekForecast,
    insideTemp,
    climateRooms,
    climateExtras,
  ] = await Promise.all([
    getWeatherForBullCreek(),
    getCalendarDays(today, primaryUser, 7),
    Promise.resolve(getTonightActivities()),
    Promise.resolve(getActivityIdeas()),
    Promise.resolve(getHouseholdXpProgress()),
    Promise.resolve(getArchivedWeekCount()),
    getWeekForecast(today, addDays(today, 6)),
    isAirconConfigured()
      ? getAverageIndoorTemp()
      : Promise.resolve(null),
    isAirconConfigured()
      ? getFreshIndoorTemps()
      : Promise.resolve([]),
    isAirconConfigured()
      ? (async () => {
          const [{ getScheduleDashboard }, { getActiveTimers }] =
            await Promise.all([
              import("@/lib/aircon/schedule-store"),
              import("@/lib/aircon/timers"),
            ]);
          const dashboard = getScheduleDashboard();
          const timers = getActiveTimers();
          const next =
            dashboard.next &&
            Date.parse(dashboard.next.intendedAt) - Date.now() <
              12 * 60 * 60 * 1000
              ? `${dashboard.next.schedule.name} · ${new Intl.DateTimeFormat(
                  "en-AU",
                  {
                    timeZone: "Australia/Perth",
                    hour: "numeric",
                    minute: "2-digit",
                  },
                ).format(new Date(dashboard.next.intendedAt))}`
              : null;
          const timer =
            timers[0] != null
              ? `Timer · ${new Intl.DateTimeFormat("en-AU", {
                  timeZone: "Australia/Perth",
                  hour: "numeric",
                  minute: "2-digit",
                }).format(new Date(timers[0].expiresAt))}`
              : null;
          return { next, timer };
        })()
      : Promise.resolve({ next: null, timer: null }),
  ]);

  const todayChores = usernames.flatMap((username) => getTodayChores(username));
  const saturdayForecast = weekForecast.find((day) => day.date === saturday);
  const weekendIdea =
    ideas.find((idea) => idea.outdoors) ?? ideas[0] ?? null;
  const outdoorActivityTitles = ideas
    .filter((idea) => idea.outdoors)
    .map((idea) => idea.title);
  const outdoorTitles = new Set(
    outdoorActivityTitles.map((title) => title.toLowerCase()),
  );

  const weekChores = weekCalendar.days.flatMap((day) => day.chores);

  return {
    today,
    weekdayLabel: formatWeekdayFull(today),
    dateLabel: `${formatDayOfMonth(today)} ${formatMonthYear(today)}`,
    weather,
    weekForecast,
    weekDays: weekCalendar.days,
    todayChores,
    tonightActivities,
    upNext: buildUpNext(today, weekCalendar.days),
    smartUpdate,
    weekSchedulePanels: buildWeekSchedulePanels(
      today,
      weekCalendar.days,
      outdoorTitles,
    ),
    weekChoresDone: weekChores.filter((chore) => chore.completed).length,
    weekChoresTotal: weekChores.length,
    gardenTasks: buildGardenTasks(weekCalendar.days),
    outdoorActivityTitles,
    currentWeekPoints: householdXp.map((row) => ({
      username: row.username,
      xp: row.weekXp,
      level: row.level,
    })),
    archivedWeekCount,
    weekendIdea,
    saturdayLabel: formatWeekdayName(saturday),
    saturdayWeather: saturdayForecast
      ? {
          temperature: saturdayForecast.temperature,
          label:
            saturdayForecast.icon === "sun"
              ? "Sunny"
              : saturdayForecast.icon === "rain"
                ? "Rain"
                : "Mixed",
        }
      : null,
    usernames,
    newsHeadlines: [
      "Perth set for warm and sunny weekend",
      "New cafe opens on South Terrace",
      "Community garden day this Saturday",
    ],
    insideTemp,
    climateRooms,
    climateAnyPowered: climateRooms.some((room) => room.power),
    climateNextLabel: climateExtras.next,
    climateTimerLabel: climateExtras.timer,
  };
}
