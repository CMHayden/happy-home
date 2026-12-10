import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  climateScheduleExecutions,
  climateWorkerHealth,
} from "@/lib/db/schema";

const STALE_MS = Number(process.env.CLIMATE_WORKER_STALE_MS ?? 3 * 60 * 1000);

export type WorkerHealthStatus = {
  online: boolean;
  lastSeenAt: string | null;
  lastHistoryAt: string | null;
  lastTimerAt: string | null;
  lastScheduleAt: string | null;
  lastAutomationAt: string | null;
  detail: string | null;
  ageMs: number | null;
  pendingSchedules?: number;
};

function latestRow() {
  return (
    db
      .select()
      .from(climateWorkerHealth)
      .all()
      .sort((a, b) => a.id - b.id)
      .at(-1) ?? null
  );
}

export function touchWorkerHealth(update: {
  lastHistoryAt?: string | null;
  lastTimerAt?: string | null;
  lastScheduleAt?: string | null;
  lastAutomationAt?: string | null;
  detail?: string | null;
}) {
  const now = new Date().toISOString();
  const existing = latestRow();

  if (!existing) {
    db.insert(climateWorkerHealth)
      .values({
        lastSeenAt: now,
        lastHistoryAt: update.lastHistoryAt ?? null,
        lastTimerAt: update.lastTimerAt ?? null,
        lastScheduleAt: update.lastScheduleAt ?? null,
        lastAutomationAt: update.lastAutomationAt ?? null,
        detail: update.detail ?? null,
      })
      .run();
    return;
  }

  db.update(climateWorkerHealth)
    .set({
      lastSeenAt: now,
      lastHistoryAt:
        update.lastHistoryAt === undefined
          ? existing.lastHistoryAt
          : update.lastHistoryAt,
      lastTimerAt:
        update.lastTimerAt === undefined
          ? existing.lastTimerAt
          : update.lastTimerAt,
      lastScheduleAt:
        update.lastScheduleAt === undefined
          ? existing.lastScheduleAt
          : update.lastScheduleAt,
      lastAutomationAt:
        update.lastAutomationAt === undefined
          ? existing.lastAutomationAt
          : update.lastAutomationAt,
      detail: update.detail === undefined ? existing.detail : update.detail,
    })
    .where(eq(climateWorkerHealth.id, existing.id))
    .run();
}

export function getWorkerHealth(): WorkerHealthStatus {
  const row = latestRow();
  if (!row) {
    return {
      online: false,
      lastSeenAt: null,
      lastHistoryAt: null,
      lastTimerAt: null,
      lastScheduleAt: null,
      lastAutomationAt: null,
      detail: null,
      ageMs: null,
    };
  }

  const ageMs = Date.now() - Date.parse(row.lastSeenAt);
  const stale = Number.isFinite(STALE_MS) ? STALE_MS : 3 * 60 * 1000;
  const pendingSchedules = db
    .select()
    .from(climateScheduleExecutions)
    .where(
      inArray(climateScheduleExecutions.status, ["pending", "claimed"]),
    )
    .all().length;

  return {
    online: Number.isFinite(ageMs) && ageMs <= stale,
    lastSeenAt: row.lastSeenAt,
    lastHistoryAt: row.lastHistoryAt,
    lastTimerAt: row.lastTimerAt,
    lastScheduleAt: row.lastScheduleAt,
    lastAutomationAt: row.lastAutomationAt,
    detail: row.detail,
    ageMs: Number.isFinite(ageMs) ? ageMs : null,
    pendingSchedules,
  };
}
