import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { friendlyError, setAirconPower } from "@/lib/aircon/runtime";
import type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
import { db } from "@/lib/db/client";
import { climateTimers } from "@/lib/db/schema";

export type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
export {
  TIMER_PRESETS_MINUTES,
  formatExpiryLocal,
  formatMinutesLabel,
  formatRemaining,
  remainingMs,
} from "@/lib/aircon/timer-types";

function nowIso() {
  return new Date().toISOString();
}

function mapTimer(row: typeof climateTimers.$inferSelect): ClimateTimerRecord {
  return {
    id: row.id,
    unitId: row.unitId,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
    status: row.status,
    lastError: row.lastError,
    claimedAt: row.claimedAt,
    completedAt: row.completedAt,
    attemptCount: row.attemptCount,
  };
}

export function getActiveTimers(unitIds?: string[]): ClimateTimerRecord[] {
  const rows = db
    .select()
    .from(climateTimers)
    .where(
      unitIds && unitIds.length > 0
        ? and(
            inArray(climateTimers.status, ["pending", "claimed"]),
            inArray(climateTimers.unitId, unitIds),
          )
        : inArray(climateTimers.status, ["pending", "claimed"]),
    )
    .orderBy(asc(climateTimers.expiresAt))
    .all();
  return rows.map(mapTimer);
}

export function getActiveTimerForUnit(unitId: string) {
  return (
    getActiveTimers([unitId]).find((timer) => timer.unitId === unitId) ?? null
  );
}

/** Recent failed timers (for UI / Smart Update), last 24h. */
export function getRecentFailedTimers(limit = 5): ClimateTimerRecord[] {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const rows = db
    .select()
    .from(climateTimers)
    .where(
      and(
        eq(climateTimers.status, "failed"),
        // completedAt stored on failure
        lte(climateTimers.expiresAt, new Date().toISOString()),
      ),
    )
    .orderBy(asc(climateTimers.expiresAt))
    .all()
    .filter((row) => (row.completedAt ?? row.expiresAt) >= cutoff)
    .slice(-limit);
  return rows.map(mapTimer);
}

export function createAutoOffTimer(
  unitId: string,
  durationMinutes: number,
): ClimateTimerRecord {
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1) {
    throw new Error("Timer duration must be at least 1 minute.");
  }
  if (durationMinutes > 24 * 60) {
    throw new Error("Timer duration cannot exceed 24 hours.");
  }

  cancelActiveTimersForUnit(unitId);

  const createdAt = nowIso();
  const expiresAt = new Date(
    Date.now() + durationMinutes * 60_000,
  ).toISOString();

  const result = db
    .insert(climateTimers)
    .values({
      unitId,
      expiresAt,
      createdAt,
      status: "pending",
      attemptCount: 0,
    })
    .run();

  const row = db
    .select()
    .from(climateTimers)
    .where(eq(climateTimers.id, Number(result.lastInsertRowid)))
    .all()[0];

  return mapTimer(row);
}

export function cancelActiveTimersForUnit(unitId: string) {
  db.update(climateTimers)
    .set({ status: "cancelled", completedAt: nowIso() })
    .where(
      and(
        eq(climateTimers.unitId, unitId),
        inArray(climateTimers.status, ["pending", "claimed"]),
      ),
    )
    .run();
}

export function cancelTimer(timerId: number) {
  db.update(climateTimers)
    .set({ status: "cancelled", completedAt: nowIso() })
    .where(
      and(
        eq(climateTimers.id, timerId),
        inArray(climateTimers.status, ["pending", "claimed"]),
      ),
    )
    .run();
}

export function claimDueTimers(limit = 10): ClimateTimerRecord[] {
  const now = nowIso();
  const staleClaimCutoff = new Date(Date.now() - 2 * 60_000).toISOString();

  db.update(climateTimers)
    .set({ status: "pending", claimedAt: null })
    .where(
      and(
        eq(climateTimers.status, "claimed"),
        lte(climateTimers.claimedAt, staleClaimCutoff),
      ),
    )
    .run();

  const due = db
    .select()
    .from(climateTimers)
    .where(
      and(
        eq(climateTimers.status, "pending"),
        lte(climateTimers.expiresAt, now),
      ),
    )
    .orderBy(asc(climateTimers.expiresAt))
    .limit(limit)
    .all();

  const claimed: ClimateTimerRecord[] = [];
  for (const row of due) {
    const result = db
      .update(climateTimers)
      .set({
        status: "claimed",
        claimedAt: now,
        attemptCount: row.attemptCount + 1,
      })
      .where(
        and(eq(climateTimers.id, row.id), eq(climateTimers.status, "pending")),
      )
      .run();
    if (result.changes === 1) {
      claimed.push(
        mapTimer({
          ...row,
          status: "claimed",
          claimedAt: now,
          attemptCount: row.attemptCount + 1,
        }),
      );
    }
  }
  return claimed;
}

/** Cancel timers when a unit is already off (external remote / manual). */
export function reconcileTimersWithStatuses(
  statuses: { id: string; power: boolean; online: boolean }[],
) {
  for (const unit of statuses) {
    if (unit.online && !unit.power) {
      cancelActiveTimersForUnit(unit.id);
    }
  }
}

export async function executeClaimedTimer(timer: ClimateTimerRecord): Promise<{
  ok: boolean;
  skipped?: boolean;
  error?: string;
}> {
  const overdueMs = Date.now() - Date.parse(timer.expiresAt);
  if (Number.isFinite(overdueMs) && overdueMs > 6 * 60 * 60 * 1000) {
    db.update(climateTimers)
      .set({
        status: "cancelled",
        completedAt: nowIso(),
        lastError: "Skipped: timer too overdue after downtime.",
      })
      .where(eq(climateTimers.id, timer.id))
      .run();
    return { ok: true, skipped: true };
  }

  try {
    const { getAirconStatus } = await import("@/lib/aircon/runtime");
    const before = await getAirconStatus(timer.unitId, { bypassCache: true });
    if (!before.online) {
      const message = "Unit unreachable — timer could not be completed.";
      db.update(climateTimers)
        .set({
          status: timer.attemptCount >= 3 ? "failed" : "pending",
          completedAt: timer.attemptCount >= 3 ? nowIso() : null,
          lastError: message,
          claimedAt: null,
        })
        .where(eq(climateTimers.id, timer.id))
        .run();
      return { ok: false, error: message };
    }

    if (!before.power) {
      db.update(climateTimers)
        .set({
          status: "completed",
          completedAt: nowIso(),
          lastError: null,
        })
        .where(eq(climateTimers.id, timer.id))
        .run();
      return { ok: true, skipped: true };
    }

    const status = await setAirconPower(timer.unitId, false);
    if (!status.power) {
      db.update(climateTimers)
        .set({ status: "completed", completedAt: nowIso(), lastError: null })
        .where(eq(climateTimers.id, timer.id))
        .run();
      return { ok: true };
    }
    db.update(climateTimers)
      .set({
        status: "failed",
        completedAt: nowIso(),
        lastError: "Unit still reported powered on after command.",
      })
      .where(eq(climateTimers.id, timer.id))
      .run();
    return { ok: false, error: "Unit still on." };
  } catch (error) {
    const message = friendlyError(error);
    const fail =
      timer.attemptCount >= 3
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
    db.update(climateTimers)
      .set(fail)
      .where(eq(climateTimers.id, timer.id))
      .run();
    return { ok: false, error: message };
  }
}

export async function processDueTimers() {
  const claimed = claimDueTimers();
  const results: {
    timerId: number;
    unitId: string;
    ok: boolean;
    error?: string;
  }[] = [];

  for (const timer of claimed) {
    const result = await executeClaimedTimer(timer);
    results.push({
      timerId: timer.id,
      unitId: timer.unitId,
      ok: result.ok,
      error: result.error,
    });
  }

  return { processed: claimed.length, results };
}
