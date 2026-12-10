import type { ClimatePresetRoomSetting } from "@/lib/aircon/preset-types";

export type ScheduleActionType = "preset" | "custom";
export type ScheduleActionKind = "start" | "end";
export type ScheduleExecutionStatus =
  | "pending"
  | "claimed"
  | "completed"
  | "failed"
  | "skipped"
  | "cancelled";
export type OverrideMode = "until_next" | "duration" | "until_cleared";

/** Weekday: 0 = Sunday … 6 = Saturday (JS). */
export type ClimateScheduleRecord = {
  id: number;
  name: string;
  description: string;
  enabled: boolean;
  days: number[];
  startTime: string; // HH:mm Perth
  endTime: string | null;
  actionType: ScheduleActionType;
  presetId: string | null;
  rooms: ClimatePresetRoomSetting[] | null;
  disabledReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ClimateScheduleExecution = {
  id: number;
  scheduleId: number;
  occurrenceKey: string;
  actionKind: ScheduleActionKind;
  intendedAt: string;
  status: ScheduleExecutionStatus;
  claimedAt: string | null;
  completedAt: string | null;
  attemptCount: number;
  resultsJson: string | null;
  lastError: string | null;
  skipReason: string | null;
  parentOccurrenceKey: string | null;
};

export type ClimateManualOverride = {
  unitId: string;
  mode: OverrideMode;
  untilAt: string | null;
  createdAt: string;
  source: string;
};

export const DAY_LABELS = [
  { day: 1, short: "M", name: "Monday" },
  { day: 2, short: "T", name: "Tuesday" },
  { day: 3, short: "W", name: "Wednesday" },
  { day: 4, short: "T", name: "Thursday" },
  { day: 5, short: "F", name: "Friday" },
  { day: 6, short: "S", name: "Saturday" },
  { day: 0, short: "S", name: "Sunday" },
] as const;

export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKENDS = [0, 6];
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export function parseTimeHm(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function formatDaysSummary(days: number[]) {
  const sorted = [...new Set(days)].sort((a, b) => {
    const order = [1, 2, 3, 4, 5, 6, 0];
    return order.indexOf(a) - order.indexOf(b);
  });
  if (sorted.length === 7) return "Every day";
  if (
    sorted.length === 5 &&
    WEEKDAYS.every((day) => sorted.includes(day))
  ) {
    return "Weekdays";
  }
  if (
    sorted.length === 2 &&
    WEEKENDS.every((day) => sorted.includes(day))
  ) {
    return "Weekends";
  }
  return sorted
    .map((day) => DAY_LABELS.find((entry) => entry.day === day)?.short ?? "?")
    .join("");
}
