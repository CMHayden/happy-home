/**
 * Pure schedule timing helpers — Australia/Perth wall clock, UTC storage.
 */
import {
  EVERY_DAY,
  parseTimeHm,
  WEEKDAYS,
  WEEKENDS,
  type ClimateScheduleRecord,
  type ScheduleActionKind,
} from "@/lib/aircon/schedule-types";

export const PERTH_TZ = "Australia/Perth";

/** Default grace for missed start actions (15 minutes). */
export const MISSED_START_GRACE_MS = 15 * 60 * 1000;

export type ScheduledOccurrence = {
  scheduleId: number;
  actionKind: ScheduleActionKind;
  /** Local Perth calendar date of the *start* day (YYYY-MM-DD). */
  startLocalDate: string;
  intendedAt: string; // UTC ISO
  occurrenceKey: string;
  parentOccurrenceKey: string | null;
};

export function perthParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PERTH_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const weekday = get("weekday");
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour") === "24" ? "0" : get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: dayMap[weekday] ?? 0,
    localDate: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

/** Convert Perth local Y-M-D + HH:mm to UTC ISO. */
export function perthLocalToUtcIso(
  localDate: string,
  timeHm: string,
): string | null {
  const parsed = parseTimeHm(timeHm);
  if (!parsed) return null;
  // Australia/Perth is fixed UTC+8 (no DST)
  const [y, m, d] = localDate.split("-").map(Number);
  const utcMs = Date.UTC(
    y,
    m - 1,
    d,
    parsed.hour - 8,
    parsed.minute,
    0,
    0,
  );
  return new Date(utcMs).toISOString();
}

export function addLocalDays(localDate: string, days: number) {
  const [y, m, d] = localDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function weekdayForLocalDate(localDate: string) {
  const [y, m, d] = localDate.split("-").map(Number);
  // Noon UTC+8 → unambiguous weekday
  const utc = Date.UTC(y, m - 1, d, 4, 0, 0);
  return perthParts(new Date(utc)).weekday;
}

export function occurrenceKey(
  scheduleId: number,
  actionKind: ScheduleActionKind,
  startLocalDate: string,
) {
  return `${scheduleId}:${actionKind}:${startLocalDate}`;
}

export function crossesMidnight(startTime: string, endTime: string) {
  const start = parseTimeHm(startTime);
  const end = parseTimeHm(endTime);
  if (!start || !end) return false;
  return end.hour * 60 + end.minute <= start.hour * 60 + start.minute;
}

/**
 * Build start (+ optional end) occurrences for a schedule on a given start local date.
 * End remains tied to the start date even when it falls on the next calendar day.
 */
export function buildOccurrencesForDate(
  schedule: Pick<
    ClimateScheduleRecord,
    "id" | "days" | "startTime" | "endTime"
  >,
  startLocalDate: string,
): ScheduledOccurrence[] {
  const weekday = weekdayForLocalDate(startLocalDate);
  if (!schedule.days.includes(weekday)) return [];

  const startAt = perthLocalToUtcIso(startLocalDate, schedule.startTime);
  if (!startAt) return [];

  const startKey = occurrenceKey(schedule.id, "start", startLocalDate);
  const out: ScheduledOccurrence[] = [
    {
      scheduleId: schedule.id,
      actionKind: "start",
      startLocalDate,
      intendedAt: startAt,
      occurrenceKey: startKey,
      parentOccurrenceKey: null,
    },
  ];

  if (schedule.endTime) {
    const endDate = crossesMidnight(schedule.startTime, schedule.endTime)
      ? addLocalDays(startLocalDate, 1)
      : startLocalDate;
    const endAt = perthLocalToUtcIso(endDate, schedule.endTime);
    if (endAt) {
      out.push({
        scheduleId: schedule.id,
        actionKind: "end",
        startLocalDate,
        intendedAt: endAt,
        occurrenceKey: occurrenceKey(schedule.id, "end", startLocalDate),
        parentOccurrenceKey: startKey,
      });
    }
  }

  return out;
}

/** Next upcoming occurrence (start or end) at or after `now`. */
export function nextOccurrence(
  schedule: ClimateScheduleRecord,
  now = new Date(),
): ScheduledOccurrence | null {
  if (!schedule.enabled || schedule.days.length === 0) return null;
  const parts = perthParts(now);
  let cursor = parts.localDate;

  for (let i = 0; i < 16; i++) {
    const occurrences = buildOccurrencesForDate(schedule, cursor).sort((a, b) =>
      a.intendedAt.localeCompare(b.intendedAt),
    );
    for (const occ of occurrences) {
      if (Date.parse(occ.intendedAt) >= now.getTime()) return occ;
    }
    cursor = addLocalDays(cursor, 1);
  }
  return null;
}

export function upcomingOccurrences(
  schedules: ClimateScheduleRecord[],
  now = new Date(),
  limit = 20,
): (ScheduledOccurrence & { schedule: ClimateScheduleRecord })[] {
  const out: (ScheduledOccurrence & { schedule: ClimateScheduleRecord })[] = [];
  for (const schedule of schedules) {
    if (!schedule.enabled) continue;
    const parts = perthParts(now);
    let cursor = parts.localDate;
    for (let i = 0; i < 14; i++) {
      for (const occ of buildOccurrencesForDate(schedule, cursor)) {
        if (Date.parse(occ.intendedAt) >= now.getTime() - MISSED_START_GRACE_MS) {
          out.push({ ...occ, schedule });
        }
      }
      cursor = addLocalDays(cursor, 1);
    }
  }
  return out
    .sort((a, b) => a.intendedAt.localeCompare(b.intendedAt))
    .slice(0, limit);
}

/**
 * Decide whether a due occurrence should run, skip, or be deferred.
 */
export function evaluateDueOccurrence(
  occ: ScheduledOccurrence,
  now = Date.now(),
  options?: { graceMs?: number },
): { action: "run" | "skip"; reason?: string } {
  const grace = options?.graceMs ?? MISSED_START_GRACE_MS;
  const intended = Date.parse(occ.intendedAt);
  if (!Number.isFinite(intended)) {
    return { action: "skip", reason: "Invalid intended timestamp." };
  }
  const overdue = now - intended;
  if (overdue < 0) {
    return { action: "skip", reason: "Not due yet." };
  }

  if (occ.actionKind === "start") {
    if (overdue > grace) {
      return {
        action: "skip",
        reason: "Missed start outside grace period.",
      };
    }
    return { action: "run" };
  }

  // End actions: allow longer catch-up (2h) then skip
  if (overdue > 2 * 60 * 60 * 1000) {
    return {
      action: "skip",
      reason: "Missed end action too overdue after downtime.",
    };
  }
  return { action: "run" };
}

export function detectScheduleOverlaps(
  schedules: ClimateScheduleRecord[],
  unitIdsForSchedule: (schedule: ClimateScheduleRecord) => string[],
): { a: number; b: number; unitId: string; summary: string }[] {
  const enabled = schedules.filter((s) => s.enabled);
  const conflicts: {
    a: number;
    b: number;
    unitId: string;
    summary: string;
  }[] = [];

  for (let i = 0; i < enabled.length; i++) {
    for (let j = i + 1; j < enabled.length; j++) {
      const a = enabled[i];
      const b = enabled[j];
      const sharedDays = a.days.filter((day) => b.days.includes(day));
      if (sharedDays.length === 0) continue;
      const unitsA = new Set(unitIdsForSchedule(a));
      const unitsB = unitIdsForSchedule(b);
      for (const unitId of unitsB) {
        if (!unitsA.has(unitId)) continue;
        if (timesOverlap(a, b)) {
          conflicts.push({
            a: a.id,
            b: b.id,
            unitId,
            summary: `"${a.name}" and "${b.name}" may overlap for ${unitId}`,
          });
        }
      }
    }
  }
  return conflicts;
}

function timesOverlap(a: ClimateScheduleRecord, b: ClimateScheduleRecord) {
  const aStart = minutesOf(a.startTime);
  const bStart = minutesOf(b.startTime);
  if (aStart == null || bStart == null) return false;

  const aEndRaw = a.endTime ? minutesOf(a.endTime) : null;
  const bEndRaw = b.endTime ? minutesOf(b.endTime) : null;
  const aEnd =
    aEndRaw == null
      ? aStart + 1
      : aEndRaw + (crossesMidnight(a.startTime, a.endTime!) ? 1440 : 0);
  const bEnd =
    bEndRaw == null
      ? bStart + 1
      : bEndRaw + (crossesMidnight(b.startTime, b.endTime!) ? 1440 : 0);

  return aStart < bEnd && bStart < aEnd;
}

function minutesOf(timeHm: string) {
  const parsed = parseTimeHm(timeHm);
  if (!parsed) return null;
  return parsed.hour * 60 + parsed.minute;
}

export function humanScheduleSummary(
  schedule: ClimateScheduleRecord,
  roomNames: string[],
  presetName?: string | null,
) {
  const days =
    schedule.days.length === 7
      ? "Every day"
      : schedule.days.length === 5 &&
          WEEKDAYS.every((d) => schedule.days.includes(d))
        ? "Every weekday"
        : schedule.days.length === 2 &&
            WEEKENDS.every((d) => schedule.days.includes(d))
          ? "Every weekend"
          : `On selected days`;

  const rooms =
    roomNames.length === 0
      ? "selected rooms"
      : roomNames.length === 1
        ? roomNames[0]
        : roomNames.join(" & ");

  const action =
    schedule.actionType === "preset" && presetName
      ? `apply “${presetName}”`
      : "run configured climate settings";

  let text = `${days} at ${formatDisplayTime(schedule.startTime)}, ${action} for ${rooms}`;
  if (schedule.endTime) {
    const nextDay = crossesMidnight(schedule.startTime, schedule.endTime);
    text += `. Turn off at ${formatDisplayTime(schedule.endTime)}${
      nextDay ? " (next day)" : ""
    }`;
  }
  return text + ".";
}

export function formatDisplayTime(timeHm: string) {
  const parsed = parseTimeHm(timeHm);
  if (!parsed) return timeHm;
  const hour12 = parsed.hour % 12 || 12;
  const suffix = parsed.hour >= 12 ? "pm" : "am";
  return `${hour12}:${String(parsed.minute).padStart(2, "0")}${suffix}`;
}

export function normalizeDays(days: number[]) {
  return [...new Set(days.filter((d) => d >= 0 && d <= 6))].sort(
    (a, b) => a - b,
  );
}

export { EVERY_DAY, WEEKDAYS, WEEKENDS };
