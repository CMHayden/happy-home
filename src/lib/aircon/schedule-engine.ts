import { and, asc, eq, inArray, lte } from "drizzle-orm";
import {
  getCommandSource,
  recordCommandSource,
} from "@/lib/aircon/command-source";
import { getAirconUnitConfigs } from "@/lib/aircon/config";
import {
  clearManualOverride,
  clearUntilNextOverrides,
  getManualOverride,
  isUnitOverridden,
} from "@/lib/aircon/overrides";
import { getClimatePreset } from "@/lib/aircon/preset-store";
import type { ClimatePresetRoomSetting } from "@/lib/aircon/preset-types";
import { applyRoomSettings, friendlyError } from "@/lib/aircon/runtime";
import {
  evaluateDueOccurrence,
  perthParts,
  upcomingOccurrences,
} from "@/lib/aircon/schedule-logic";
import {
  getClimateSchedule,
  listClimateSchedules,
  unitIdsForSchedule,
  upsertPendingExecution,
} from "@/lib/aircon/schedule-store";
import {
  cancelActiveTimersForUnit,
  getActiveTimerForUnit,
} from "@/lib/aircon/timers";
import { db } from "@/lib/db/client";
import { climateScheduleExecutions } from "@/lib/db/schema";

function nowIso() {
  return new Date().toISOString();
}

/** Materialise near-term occurrences into execution rows. */
export function materialiseUpcomingExecutions(horizonHours = 36) {
  const schedules = listClimateSchedules().filter((s) => s.enabled);
  const upcoming = upcomingOccurrences(schedules, new Date(), 80);
  const horizon = Date.now() + horizonHours * 60 * 60 * 1000;

  let created = 0;
  for (const occ of upcoming) {
    if (Date.parse(occ.intendedAt) > horizon) continue;
    const before = upsertPendingExecution({
      scheduleId: occ.scheduleId,
      occurrenceKey: occ.occurrenceKey,
      actionKind: occ.actionKind,
      intendedAt: occ.intendedAt,
      parentOccurrenceKey: occ.parentOccurrenceKey,
    });
    if (before?.status === "pending" && before.attemptCount === 0) {
      created += 1;
    }
  }
  return { created, pending: upcoming.length };
}

export function claimDueScheduleExecutions(limit = 10) {
  const now = nowIso();
  const staleClaimCutoff = new Date(Date.now() - 2 * 60_000).toISOString();

  db.update(climateScheduleExecutions)
    .set({ status: "pending", claimedAt: null })
    .where(
      and(
        eq(climateScheduleExecutions.status, "claimed"),
        lte(climateScheduleExecutions.claimedAt, staleClaimCutoff),
      ),
    )
    .run();

  const due = db
    .select()
    .from(climateScheduleExecutions)
    .where(
      and(
        eq(climateScheduleExecutions.status, "pending"),
        lte(climateScheduleExecutions.intendedAt, now),
      ),
    )
    .orderBy(asc(climateScheduleExecutions.intendedAt))
    .limit(limit)
    .all();

  const claimed = [];
  for (const row of due) {
    const result = db
      .update(climateScheduleExecutions)
      .set({
        status: "claimed",
        claimedAt: now,
        attemptCount: row.attemptCount + 1,
      })
      .where(
        and(
          eq(climateScheduleExecutions.id, row.id),
          eq(climateScheduleExecutions.status, "pending"),
        ),
      )
      .run();
    if (result.changes === 1) {
      claimed.push({
        ...row,
        status: "claimed" as const,
        claimedAt: now,
        attemptCount: row.attemptCount + 1,
      });
    }
  }
  return claimed;
}

function roomsForScheduleAction(
  scheduleId: number,
  actionKind: "start" | "end",
): {
  rooms: ClimatePresetRoomSetting[];
  scheduleName: string;
  error?: string;
} {
  const schedule = getClimateSchedule(scheduleId);
  if (!schedule) {
    return { rooms: [], scheduleName: "Unknown", error: "Schedule missing." };
  }
  if (!schedule.enabled) {
    return {
      rooms: [],
      scheduleName: schedule.name,
      error: "Schedule disabled.",
    };
  }

  if (actionKind === "end") {
    const unitIds = unitIdsForSchedule(schedule);
    return {
      scheduleName: schedule.name,
      rooms: unitIds.map((unitId) => ({ unitId, power: false })),
    };
  }

  if (schedule.actionType === "preset") {
    if (!schedule.presetId) {
      return {
        rooms: [],
        scheduleName: schedule.name,
        error: "Linked preset missing.",
      };
    }
    const preset = getClimatePreset(schedule.presetId);
    if (!preset) {
      return {
        rooms: [],
        scheduleName: schedule.name,
        error: "Linked preset was deleted.",
      };
    }
    return { rooms: preset.rooms, scheduleName: schedule.name };
  }

  return {
    rooms: schedule.rooms ?? [],
    scheduleName: schedule.name,
  };
}

/**
 * Track which schedule occurrence "owns" a unit after a start, so stale end
 * actions can be skipped. Persisted via command-source detail.
 */
export function getScheduleOwnership(unitId: string) {
  const row = getCommandSource(unitId);
  if (!row || row.source !== "schedule") return null;
  const match = /^own:(.+)$/.exec(row.detail ?? "");
  return match?.[1] ?? null;
}

export function setScheduleOwnership(unitId: string, occurrenceKey: string) {
  recordCommandSource(unitId, "schedule", `own:${occurrenceKey}`);
}

export function clearScheduleOwnership(unitId: string, occurrenceKey?: string) {
  const current = getScheduleOwnership(unitId);
  if (!occurrenceKey || current === occurrenceKey) {
    recordCommandSource(unitId, "schedule", "cleared");
  }
}

async function executeClaimedSchedule(row: {
  id: number;
  scheduleId: number;
  occurrenceKey: string;
  actionKind: "start" | "end";
  intendedAt: string;
  attemptCount: number;
  parentOccurrenceKey: string | null;
}) {
  const decision = evaluateDueOccurrence({
    scheduleId: row.scheduleId,
    actionKind: row.actionKind,
    startLocalDate: row.occurrenceKey.split(":")[2] ?? "",
    intendedAt: row.intendedAt,
    occurrenceKey: row.occurrenceKey,
    parentOccurrenceKey: row.parentOccurrenceKey,
  });

  if (decision.action === "skip") {
    db.update(climateScheduleExecutions)
      .set({
        status: "skipped",
        completedAt: nowIso(),
        skipReason: decision.reason ?? "Skipped.",
      })
      .where(eq(climateScheduleExecutions.id, row.id))
      .run();
    return { ok: true, skipped: true };
  }

  const prepared = roomsForScheduleAction(row.scheduleId, row.actionKind);
  if (prepared.error || prepared.rooms.length === 0) {
    db.update(climateScheduleExecutions)
      .set({
        status: "failed",
        completedAt: nowIso(),
        lastError: prepared.error ?? "No rooms.",
      })
      .where(eq(climateScheduleExecutions.id, row.id))
      .run();
    return { ok: false, error: prepared.error };
  }

  const roomsToRun: ClimatePresetRoomSetting[] = [];
  const skippedResults: {
    unitId: string;
    name: string;
    ok: boolean;
    error?: string;
  }[] = [];
  const nameById = new Map(
    getAirconUnitConfigs().map((unit) => [unit.id, unit.name]),
  );

  for (const room of prepared.rooms) {
    const name = nameById.get(room.unitId) ?? room.unitId;

    if (isUnitOverridden(room.unitId)) {
      const override = getManualOverride(room.unitId);
      skippedResults.push({
        unitId: room.unitId,
        name,
        ok: true,
        error: "Skipped: manual override active.",
      });
      // until_next is one-shot: the due start consumes it so later schedules can run.
      if (row.actionKind === "start" && override?.mode === "until_next") {
        clearManualOverride(room.unitId);
      }
      continue;
    }

    if (row.actionKind === "end") {
      const owner = getScheduleOwnership(room.unitId);
      const parentKey = row.parentOccurrenceKey;
      if (owner && parentKey && owner !== parentKey) {
        skippedResults.push({
          unitId: room.unitId,
          name,
          ok: true,
          error: "Skipped: superseded by a later start.",
        });
        continue;
      }
    }

    // Timer conflict: schedule end cancels timer; schedule start replaces timer via apply
    if (row.actionKind === "end") {
      const timer = getActiveTimerForUnit(room.unitId);
      if (timer) cancelActiveTimersForUnit(room.unitId);
    }

    roomsToRun.push(room);
  }

  try {
    const applied =
      roomsToRun.length === 0
        ? { ok: true, results: [] as { unitId: string; name: string; ok: boolean; error?: string }[] }
        : await applyRoomSettings(roomsToRun, {
            source: "schedule",
            detail: prepared.scheduleName,
            setOverride: false,
          });

    const results = [...skippedResults, ...applied.results];

    if (row.actionKind === "start") {
      for (const room of roomsToRun) {
        const result = applied.results.find((r) => r.unitId === room.unitId);
        if (result?.ok) {
          setScheduleOwnership(room.unitId, row.occurrenceKey);
          clearUntilNextOverrides([room.unitId]);
        }
      }
    } else {
      for (const room of roomsToRun) {
        clearScheduleOwnership(room.unitId, row.parentOccurrenceKey ?? undefined);
      }
    }

    const failed = results.filter((r) => !r.ok && !r.error?.startsWith("Skipped"));
    const transient =
      failed.length > 0 &&
      failed.every((r) => isTransientDeviceError(r.error));

    // Soft LAN blips: re-queue instead of burning the day's occurrence.
    if (transient && row.attemptCount < 3) {
      db.update(climateScheduleExecutions)
        .set({
          status: "pending",
          claimedAt: null,
          completedAt: null,
          resultsJson: JSON.stringify(results),
          lastError: failed.map((r) => `${r.name}: ${r.error}`).join(" · "),
        })
        .where(eq(climateScheduleExecutions.id, row.id))
        .run();
      return { ok: false, results };
    }

    const status =
      failed.length === 0
        ? "completed"
        : failed.length === results.length
          ? "failed"
          : "completed";

    db.update(climateScheduleExecutions)
      .set({
        status,
        completedAt: nowIso(),
        resultsJson: JSON.stringify(results),
        lastError:
          failed.length > 0
            ? failed.map((r) => `${r.name}: ${r.error}`).join(" · ")
            : null,
      })
      .where(eq(climateScheduleExecutions.id, row.id))
      .run();

    return { ok: failed.length === 0, results };
  } catch (error) {
    const message = friendlyError(error);
    const fail =
      row.attemptCount >= 3
        ? {
            status: "failed" as const,
            completedAt: nowIso(),
            lastError: message,
            claimedAt: null,
          }
        : {
            status: "pending" as const,
            lastError: message,
            claimedAt: null,
          };
    db.update(climateScheduleExecutions).set(fail).where(eq(climateScheduleExecutions.id, row.id)).run();
    return { ok: false, error: message };
  }
}

function isTransientDeviceError(message?: string) {
  if (!message) return false;
  return /offline|unreachable|timeout|EHOSTUNREACH|ECONNREFUSED|ECONNRESET/i.test(
    message,
  );
}

export async function processDueSchedules() {
  materialiseUpcomingExecutions();
  const claimed = claimDueScheduleExecutions();
  const results = [];
  for (const row of claimed) {
    const result = await executeClaimedSchedule({
      id: row.id,
      scheduleId: row.scheduleId,
      occurrenceKey: row.occurrenceKey,
      actionKind: row.actionKind as "start" | "end",
      intendedAt: row.intendedAt,
      attemptCount: row.attemptCount,
      parentOccurrenceKey: row.parentOccurrenceKey,
    });
    results.push({
      occurrenceKey: row.occurrenceKey,
      ok: result.ok,
      error: "error" in result ? result.error : undefined,
    });
  }
  return {
    processed: claimed.length,
    results,
    perth: perthParts(),
  };
}

/** Manual run of a schedule start action (authenticated UI). */
export async function runScheduleNow(scheduleId: number) {
  const schedule = getClimateSchedule(scheduleId);
  if (!schedule) throw new Error("Schedule not found.");
  const prepared = roomsForScheduleAction(scheduleId, "start");
  if (prepared.error) throw new Error(prepared.error);
  return applyRoomSettings(prepared.rooms, {
    source: "schedule",
    detail: `${prepared.scheduleName} (manual run)`,
    setOverride: true,
  });
}

export function pendingScheduleCount() {
  return db
    .select()
    .from(climateScheduleExecutions)
    .where(
      inArray(climateScheduleExecutions.status, ["pending", "claimed"]),
    )
    .all().length;
}
