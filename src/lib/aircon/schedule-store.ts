import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getAirconUnitConfigs } from "@/lib/aircon/config";
import { getClimatePreset } from "@/lib/aircon/preset-store";
import type { ClimatePresetRoomSetting } from "@/lib/aircon/preset-types";
import {
  detectScheduleOverlaps,
  humanScheduleSummary,
  nextOccurrence,
  normalizeDays,
  upcomingOccurrences,
} from "@/lib/aircon/schedule-logic";
import {
  parseTimeHm,
  type ClimateScheduleExecution,
  type ClimateScheduleRecord,
  type ScheduleActionType,
} from "@/lib/aircon/schedule-types";
import { db } from "@/lib/db/client";
import {
  climateScheduleExecutions,
  climateSchedules,
} from "@/lib/db/schema";

function nowIso() {
  return new Date().toISOString();
}

function parseDays(json: string): number[] {
  try {
    const raw = JSON.parse(json) as number[];
    return Array.isArray(raw) ? normalizeDays(raw) : [];
  } catch {
    return [];
  }
}

function parseRooms(json: string | null): ClimatePresetRoomSetting[] | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as ClimatePresetRoomSetting[];
    return Array.isArray(raw) ? raw : null;
  } catch {
    return null;
  }
}

function mapSchedule(
  row: typeof climateSchedules.$inferSelect,
): ClimateScheduleRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    enabled: row.enabled === 1,
    days: parseDays(row.daysJson),
    startTime: row.startTime,
    endTime: row.endTime,
    actionType: row.actionType as ScheduleActionType,
    presetId: row.presetId,
    rooms: parseRooms(row.roomsJson),
    disabledReason: row.disabledReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapExecution(
  row: typeof climateScheduleExecutions.$inferSelect,
): ClimateScheduleExecution {
  return {
    id: row.id,
    scheduleId: row.scheduleId,
    occurrenceKey: row.occurrenceKey,
    actionKind: row.actionKind as ClimateScheduleExecution["actionKind"],
    intendedAt: row.intendedAt,
    status: row.status as ClimateScheduleExecution["status"],
    claimedAt: row.claimedAt,
    completedAt: row.completedAt,
    attemptCount: row.attemptCount,
    resultsJson: row.resultsJson,
    lastError: row.lastError,
    skipReason: row.skipReason,
    parentOccurrenceKey: row.parentOccurrenceKey,
  };
}

export function listClimateSchedules(): ClimateScheduleRecord[] {
  return db
    .select()
    .from(climateSchedules)
    .orderBy(asc(climateSchedules.name))
    .all()
    .map(mapSchedule);
}

export function getClimateSchedule(id: number) {
  const row = db
    .select()
    .from(climateSchedules)
    .where(eq(climateSchedules.id, id))
    .all()[0];
  return row ? mapSchedule(row) : null;
}

export type ScheduleWriteInput = {
  name: string;
  description?: string;
  enabled?: boolean;
  days: number[];
  startTime: string;
  endTime?: string | null;
  actionType: ScheduleActionType;
  presetId?: string | null;
  rooms?: ClimatePresetRoomSetting[] | null;
};

function validateScheduleInput(input: ScheduleWriteInput) {
  const name = input.name.trim();
  if (!name) throw new Error("Schedule name is required.");
  if (!parseTimeHm(input.startTime)) {
    throw new Error("Start time must be HH:mm.");
  }
  if (input.endTime && !parseTimeHm(input.endTime)) {
    throw new Error("End time must be HH:mm.");
  }
  const days = normalizeDays(input.days);
  if (days.length === 0) throw new Error("Select at least one day.");

  if (input.actionType === "preset") {
    if (!input.presetId) throw new Error("Select a preset.");
    const preset = getClimatePreset(input.presetId);
    if (!preset) throw new Error("Linked preset not found.");
  } else {
    if (!input.rooms || input.rooms.length === 0) {
      throw new Error("Configure at least one room.");
    }
    const configs = new Set(getAirconUnitConfigs().map((u) => u.id));
    for (const room of input.rooms) {
      if (!configs.has(room.unitId)) {
        throw new Error(`Unknown unit “${room.unitId}”.`);
      }
    }
  }

  return {
    name,
    description: (input.description ?? "").trim(),
    enabled: input.enabled !== false,
    days,
    startTime: input.startTime,
    endTime: input.endTime || null,
    actionType: input.actionType,
    presetId: input.actionType === "preset" ? input.presetId! : null,
    rooms: input.actionType === "custom" ? input.rooms! : null,
  };
}

export function createClimateSchedule(
  input: ScheduleWriteInput,
): ClimateScheduleRecord {
  const valid = validateScheduleInput(input);
  const now = nowIso();
  const result = db
    .insert(climateSchedules)
    .values({
      name: valid.name,
      description: valid.description,
      enabled: valid.enabled ? 1 : 0,
      daysJson: JSON.stringify(valid.days),
      startTime: valid.startTime,
      endTime: valid.endTime,
      actionType: valid.actionType,
      presetId: valid.presetId,
      roomsJson: valid.rooms ? JSON.stringify(valid.rooms) : null,
      disabledReason: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getClimateSchedule(Number(result.lastInsertRowid))!;
}

export function updateClimateSchedule(
  id: number,
  input: ScheduleWriteInput,
): ClimateScheduleRecord {
  const existing = getClimateSchedule(id);
  if (!existing) throw new Error("Schedule not found.");
  const valid = validateScheduleInput(input);
  const timingChanged =
    existing.startTime !== valid.startTime ||
    existing.endTime !== valid.endTime ||
    existing.days.join(",") !== valid.days.join(",");

  db.update(climateSchedules)
    .set({
      name: valid.name,
      description: valid.description,
      enabled: valid.enabled ? 1 : 0,
      daysJson: JSON.stringify(valid.days),
      startTime: valid.startTime,
      endTime: valid.endTime,
      actionType: valid.actionType,
      presetId: valid.presetId,
      roomsJson: valid.rooms ? JSON.stringify(valid.rooms) : null,
      disabledReason: null,
      updatedAt: nowIso(),
    })
    .where(eq(climateSchedules.id, id))
    .run();

  // Free occurrence keys so the worker can rematerialise with new times.
  // Include completed: a same-day retune must replace today's already-finished row.
  if (timingChanged) {
    db.delete(climateScheduleExecutions)
      .where(eq(climateScheduleExecutions.scheduleId, id))
      .run();
  }

  return getClimateSchedule(id)!;
}

export function duplicateClimateSchedule(id: number) {
  const existing = getClimateSchedule(id);
  if (!existing) throw new Error("Schedule not found.");
  return createClimateSchedule({
    name: `${existing.name} copy`,
    description: existing.description,
    enabled: false,
    days: existing.days,
    startTime: existing.startTime,
    endTime: existing.endTime,
    actionType: existing.actionType,
    presetId: existing.presetId,
    rooms: existing.rooms,
  });
}

export function deleteClimateSchedule(id: number) {
  // Cancel pending/claimed executions
  db.update(climateScheduleExecutions)
    .set({
      status: "cancelled",
      completedAt: nowIso(),
      skipReason: "Schedule deleted.",
    })
    .where(
      and(
        eq(climateScheduleExecutions.scheduleId, id),
        inArray(climateScheduleExecutions.status, ["pending", "claimed"]),
      ),
    )
    .run();

  db.delete(climateSchedules).where(eq(climateSchedules.id, id)).run();
}

export function setScheduleEnabled(id: number, enabled: boolean) {
  const existing = getClimateSchedule(id);
  if (!existing) throw new Error("Schedule not found.");
  if (enabled && existing.disabledReason?.includes("deleted")) {
    throw new Error(
      existing.disabledReason || "Schedule cannot be enabled.",
    );
  }
  db.update(climateSchedules)
    .set({
      enabled: enabled ? 1 : 0,
      disabledReason: enabled ? null : existing.disabledReason,
      updatedAt: nowIso(),
    })
    .where(eq(climateSchedules.id, id))
    .run();

  if (!enabled) {
    db.update(climateScheduleExecutions)
      .set({
        status: "cancelled",
        completedAt: nowIso(),
        skipReason: "Schedule disabled.",
      })
      .where(
        and(
          eq(climateScheduleExecutions.scheduleId, id),
          inArray(climateScheduleExecutions.status, ["pending", "claimed"]),
        ),
      )
      .run();
  }

  return getClimateSchedule(id)!;
}

export function unitIdsForSchedule(schedule: ClimateScheduleRecord): string[] {
  if (schedule.actionType === "preset" && schedule.presetId) {
    const preset = getClimatePreset(schedule.presetId);
    return preset?.rooms.map((room) => room.unitId) ?? [];
  }
  return schedule.rooms?.map((room) => room.unitId) ?? [];
}

export function findScheduleConflicts(schedules?: ClimateScheduleRecord[]) {
  const list = schedules ?? listClimateSchedules();
  return detectScheduleOverlaps(list, unitIdsForSchedule);
}

export function getScheduleDashboard() {
  const schedules = listClimateSchedules();
  const upcoming = upcomingOccurrences(schedules, new Date(), 12);
  const next = upcoming[0] ?? null;
  const finished = listFinishedExecutions(40);
  const conflicts = findScheduleConflicts(schedules);

  const withMeta = schedules.map((schedule) => {
    const nextOcc = nextOccurrence(schedule);
    const last =
      finished.find((row) => row.scheduleId === schedule.id) ?? null;
    const preset =
      schedule.actionType === "preset" && schedule.presetId
        ? getClimatePreset(schedule.presetId)
        : null;
    const names = unitIdsForSchedule(schedule).map((id) => {
      const config = getAirconUnitConfigs().find((unit) => unit.id === id);
      return config?.name ?? id;
    });
    return {
      schedule,
      next: nextOcc,
      last,
      summary: humanScheduleSummary(schedule, names, preset?.name),
      roomNames: names,
      presetName: preset?.name ?? null,
    };
  });

  return {
    schedules: withMeta,
    next,
    upcoming,
    // Activity feed: finished runs only — future pending belongs under Next.
    recent: finished,
    conflicts,
  };
}

export function listRecentExecutions(limit = 40): ClimateScheduleExecution[] {
  return db
    .select()
    .from(climateScheduleExecutions)
    .orderBy(desc(climateScheduleExecutions.intendedAt))
    .limit(limit)
    .all()
    .map(mapExecution);
}

/** Past attempts only (excludes not-yet-due pending/claimed). */
export function listFinishedExecutions(limit = 40): ClimateScheduleExecution[] {
  return db
    .select()
    .from(climateScheduleExecutions)
    .where(
      inArray(climateScheduleExecutions.status, [
        "completed",
        "failed",
        "skipped",
        "cancelled",
      ]),
    )
    .orderBy(desc(climateScheduleExecutions.completedAt))
    .limit(limit)
    .all()
    .map(mapExecution);
}

export function getExecutionByKey(occurrenceKey: string) {
  const row = db
    .select()
    .from(climateScheduleExecutions)
    .where(eq(climateScheduleExecutions.occurrenceKey, occurrenceKey))
    .all()[0];
  return row ? mapExecution(row) : null;
}

export function upsertPendingExecution(input: {
  scheduleId: number;
  occurrenceKey: string;
  actionKind: "start" | "end";
  intendedAt: string;
  parentOccurrenceKey?: string | null;
}) {
  const existing = getExecutionByKey(input.occurrenceKey);
  if (existing) {
    // In-flight claim stays put.
    if (existing.status === "claimed") {
      return existing;
    }

    // Refresh or revive whenever the intended time changed (including a
    // completed same-day run after the user retimed the schedule).
    const timingMismatch = existing.intendedAt !== input.intendedAt;
    const reviveStatuses = new Set([
      "pending",
      "failed",
      "cancelled",
      "skipped",
      "completed",
    ]);
    if (reviveStatuses.has(existing.status) && timingMismatch) {
      db.update(climateScheduleExecutions)
        .set({
          status: "pending",
          intendedAt: input.intendedAt,
          actionKind: input.actionKind,
          parentOccurrenceKey: input.parentOccurrenceKey ?? null,
          claimedAt: null,
          completedAt: null,
          attemptCount: 0,
          lastError: null,
          skipReason: null,
          resultsJson: null,
        })
        .where(eq(climateScheduleExecutions.id, existing.id))
        .run();
      return getExecutionByKey(input.occurrenceKey);
    }

    return existing;
  }

  try {
    db.insert(climateScheduleExecutions)
      .values({
        scheduleId: input.scheduleId,
        occurrenceKey: input.occurrenceKey,
        actionKind: input.actionKind,
        intendedAt: input.intendedAt,
        status: "pending",
        attemptCount: 0,
        parentOccurrenceKey: input.parentOccurrenceKey ?? null,
      })
      .run();
  } catch {
    // unique race
  }
  return getExecutionByKey(input.occurrenceKey);
}
