const PERTH_TIMEZONE = "Australia/Perth";

export function getTodayDateString(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PERTH_TIMEZONE,
  }).format(date);
}

export function daysBetween(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate}T12:00:00`);
  const end = Date.parse(`${endDate}T12:00:00`);
  return Math.round((end - start) / 86_400_000);
}

export function formatTodayDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: PERTH_TIMEZONE,
  }).formatToParts(date);

  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";

  return `${weekday} ${day} ${month}`;
}

export function isSundayInPerth(date = new Date()) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    weekday: "short",
  }).format(date);
  return weekday === "Sun";
}

export function getPerthClock(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: PERTH_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  return {
    hour: Number(parts.find((part) => part.type === "hour")?.value ?? 0),
    minute: Number(parts.find((part) => part.type === "minute")?.value ?? 0),
  };
}

function getPerthWeekday(dateStr: string) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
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

function addDays(dateStr: string, days: number) {
  const date = new Date(`${dateStr}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getTomorrowDateString() {
  return addDays(getTodayDateString(), 1);
}

export { addDays };

export function getWeekRangeForDate(dateStr: string) {
  const weekday = getPerthWeekday(dateStr);
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const weekStart = addDays(dateStr, -daysFromMonday);
  const weekEnd = addDays(weekStart, 6);
  return { weekStart, weekEnd };
}

export function getWeekDays(weekStart: string) {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

export function formatWeekdayShort(dateStr: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    weekday: "short",
  })
    .format(new Date(`${dateStr}T12:00:00`))
    .slice(0, 3)
    .toUpperCase();
}

export function formatDayOfMonth(dateStr: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    day: "numeric",
  }).format(new Date(`${dateStr}T12:00:00`));
}

export function formatMonthYear(dateStr: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    month: "long",
  })
    .format(new Date(`${dateStr}T12:00:00`))
    .toUpperCase();
}

export function formatWeekdayLetter(dateStr: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    weekday: "narrow",
  }).format(new Date(`${dateStr}T12:00:00`));
}

export function formatWeekdayFull(dateStr: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    weekday: "long",
  })
    .format(new Date(`${dateStr}T12:00:00`))
    .toUpperCase();
}

export function formatWeekdayName(dateStr: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PERTH_TIMEZONE,
    weekday: "long",
  }).format(new Date(`${dateStr}T12:00:00`));
}

export function getNextSaturday(fromDate: string) {
  const weekday = getPerthWeekday(fromDate);
  if (weekday === 6) return fromDate;
  const daysUntilSaturday = (6 - weekday + 7) % 7;
  return addDays(fromDate, daysUntilSaturday);
}

export const weekdayKeys = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;

export type WeekdayKey = (typeof weekdayKeys)[number];

const weekdayLabels: Record<WeekdayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export function formatWeekdayLabel(weekday: WeekdayKey) {
  return weekdayLabels[weekday];
}

export function getWeekdayKeyForDate(dateStr: string): WeekdayKey {
  const { weekStart } = getWeekRangeForDate(dateStr);
  const index = getWeekDays(weekStart).indexOf(dateStr);
  return weekdayKeys[index] ?? "mon";
}

export function getDateForWeekdayInCurrentWeek(
  weekday: WeekdayKey,
  fromDate = getTodayDateString(),
) {
  const { weekStart } = getWeekRangeForDate(fromDate);
  const index = weekdayKeys.indexOf(weekday);
  return addDays(weekStart, index);
}

/** Next occurrence of weekday on or after fromDate (rolls to next week if already passed). */
export function getNextDateForWeekday(
  weekday: WeekdayKey,
  fromDate = getTodayDateString(),
) {
  const candidate = getDateForWeekdayInCurrentWeek(weekday, fromDate);
  if (candidate >= fromDate) return candidate;
  return addDays(candidate, 7);
}

export function formatUpcomingDayLabel(dateStr: string, fromDate = getTodayDateString()) {
  const weekday = formatWeekdayLabel(getWeekdayKeyForDate(dateStr));
  const days = daysBetween(fromDate, dateStr);

  if (days === 0) return `${weekday} · today`;
  if (days === 1) return `${weekday} · tomorrow`;
  return `${weekday} · in ${days} days`;
}
