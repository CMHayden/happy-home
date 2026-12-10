import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import {
  aggregateForChart,
  buildHistoryInsights,
  computeRoomStats,
  rangeStartIso,
  type ClimateReadingPoint,
  type HistoryDashboardData,
  type HistoryRange,
} from "@/lib/aircon/analytics";
import { getAirconUnitConfigs } from "@/lib/aircon/config";
import { getAirconStatuses, isAirconConfigured } from "@/lib/aircon/runtime";
import { db } from "@/lib/db/client";
import { climateReadings } from "@/lib/db/schema";

export type { HistoryDashboardData as HistoryDashboard } from "@/lib/aircon/analytics";

const HISTORY_POLL_MS = Number(process.env.CLIMATE_POLL_MS ?? 5 * 60 * 1000);

function bucketIso(now = Date.now()) {
  const bucket = Math.floor(now / HISTORY_POLL_MS) * HISTORY_POLL_MS;
  return new Date(bucket).toISOString();
}

function decodeReading(row: typeof climateReadings.$inferSelect): ClimateReadingPoint {
  return {
    unitId: row.unitId,
    recordedAt: row.recordedAt,
    indoorTemp: row.indoorTemp == null ? null : row.indoorTemp / 10,
    outdoorTemp: row.outdoorTemp == null ? null : row.outdoorTemp / 10,
    targetTemp: row.targetTemp == null ? null : row.targetTemp / 10,
    power: row.power === 1,
    mode: row.mode,
    fan: row.fan,
    energyKwh: row.energyKwh == null ? null : row.energyKwh / 100,
    compressorDemand:
      row.compressorDemand == null ? null : row.compressorDemand === 1,
    defrosting: row.defrosting == null ? null : row.defrosting === 1,
  };
}

/** Store one snapshot per configured unit. Deduped by unit + poll bucket. */
export async function recordClimateSnapshots() {
  if (!isAirconConfigured()) return { recorded: 0, skipped: 0, skippedIds: [] as string[] };

  const statuses = await getAirconStatuses({ bypassCache: true });
  const { reconcileTimersWithStatuses } = await import("@/lib/aircon/timers");
  reconcileTimersWithStatuses(statuses);

  const recordedAt = bucketIso();
  let recorded = 0;
  let skipped = 0;
  const skippedIds: string[] = [];

  for (const unit of statuses) {
    if (!unit.online || unit.fetchedAt == null) {
      skipped += 1;
      skippedIds.push(unit.id);
      continue;
    }
    // Don't persist stale last-known values as a fresh sample
    if (Date.now() - unit.fetchedAt > 90_000) {
      skipped += 1;
      skippedIds.push(unit.id);
      continue;
    }

    try {
      db.insert(climateReadings)
        .values({
          unitId: unit.id,
          recordedAt,
          indoorTemp:
            unit.indoorTemp == null ? null : Math.round(unit.indoorTemp * 10),
          outdoorTemp:
            unit.outdoorTemp == null
              ? null
              : Math.round(unit.outdoorTemp * 10),
          targetTemp: Math.round(unit.targetTemp * 10),
          power: unit.power ? 1 : 0,
          mode: unit.mode,
          fan: unit.fan,
          energyKwh:
            unit.energyKwh == null ? null : Math.round(unit.energyKwh * 100),
          compressorDemand:
            unit.compressorDemand == null
              ? null
              : unit.compressorDemand
                ? 1
                : 0,
          defrosting:
            unit.defrosting == null ? null : unit.defrosting ? 1 : 0,
        })
        .run();
      recorded += 1;
    } catch {
      // Unique constraint = already recorded this bucket
      skipped += 1;
    }
  }

  return { recorded, skipped, skippedIds };
}

export function getClimateReadingsSince(
  isoStart: string,
  unitIds?: string[],
): ClimateReadingPoint[] {
  const rows =
    unitIds && unitIds.length > 0
      ? db
          .select()
          .from(climateReadings)
          .where(
            and(
              gte(climateReadings.recordedAt, isoStart),
              inArray(climateReadings.unitId, unitIds),
            ),
          )
          .orderBy(asc(climateReadings.recordedAt))
          .all()
      : db
          .select()
          .from(climateReadings)
          .where(gte(climateReadings.recordedAt, isoStart))
          .orderBy(asc(climateReadings.recordedAt))
          .all();

  return rows.map(decodeReading);
}

export function getLatestClimateReadingAt() {
  const row = db
    .select({ recordedAt: climateReadings.recordedAt })
    .from(climateReadings)
    .orderBy(desc(climateReadings.recordedAt))
    .limit(1)
    .all()[0];
  return row?.recordedAt ?? null;
}

export function getReadingCount() {
  return db.select().from(climateReadings).all().length;
}

export function getHistoryDashboard(options: {
  range: HistoryRange;
  unitId?: string | "all";
}): HistoryDashboardData {
  const configs = getAirconUnitConfigs();
  const unitId = options.unitId && options.unitId !== "all" ? options.unitId : null;
  const selectedConfigs = unitId
    ? configs.filter((unit) => unit.id === unitId)
    : configs;
  const unitIds = selectedConfigs.map((unit) => unit.id);

  const start = rangeStartIso(options.range);
  const points =
    unitIds.length === 0 ? [] : getClimateReadingsSince(start, unitIds);
  const lastRecordedAt = getLatestClimateReadingAt();
  const readingCount = points.length;
  const chartPoints = aggregateForChart(points, options.range);

  const stats = selectedConfigs.map((config) => {
    const unitPoints = points.filter((point) => point.unitId === config.id);
    return {
      unitId: config.id,
      name: config.name,
      stats: computeRoomStats(unitPoints),
    };
  });

  const insights = buildHistoryInsights(stats);

  let emptyReason: HistoryDashboardData["emptyReason"] = null;
  if (readingCount === 0) {
    emptyReason = lastRecordedAt ? "insufficient" : "collecting";
  } else if (readingCount < 4) {
    emptyReason = "insufficient";
  }

  return {
    range: options.range,
    unitIds,
    lastRecordedAt,
    readingCount,
    points,
    chartPoints,
    stats,
    insights,
    emptyReason: readingCount >= 4 ? null : emptyReason ?? "none",
  };
}

export function getUnitNameMap() {
  return new Map(getAirconUnitConfigs().map((unit) => [unit.id, unit.name]));
}

export function getReadingsForUnit(unitId: string, range: HistoryRange) {
  return getClimateReadingsSince(rangeStartIso(range), [unitId]);
}
