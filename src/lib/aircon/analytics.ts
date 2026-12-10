/**
 * Pure climate history analytics — no DB / device I/O.
 * Temps in the reading model are already °C (decoded from tenths by the query layer).
 */

export type HistoryRange = "24h" | "7d" | "30d";

export type ClimateReadingPoint = {
  unitId: string;
  recordedAt: string; // UTC ISO
  indoorTemp: number | null;
  outdoorTemp: number | null;
  targetTemp: number | null;
  power: boolean;
  mode: string | null;
  fan: string | null;
  energyKwh: number | null;
  /** Observed demand flag; null when not recorded historically. */
  compressorDemand?: boolean | null;
  defrosting?: boolean | null;
};

export type ComfortRange = { min: number; max: number };

export const DEFAULT_COMFORT_RANGE: ComfortRange = { min: 22, max: 26 };

export type CoolingSession = {
  unitId: string;
  startAt: string;
  endAt: string;
  startIndoor: number;
  endIndoor: number;
  targetTemp: number | null;
  durationMs: number;
  deltaC: number;
  rateCPerHour: number;
  estimated: true;
};

export type HistoryInsight = {
  id: string;
  toneBg: string;
  headline: string;
  body: string;
};

export type HistoryDashboardData = {
  range: HistoryRange;
  unitIds: string[];
  lastRecordedAt: string | null;
  readingCount: number;
  points: ClimateReadingPoint[];
  chartPoints: ClimateReadingPoint[];
  stats: { unitId: string; name: string; stats: RoomHistoryStats }[];
  insights: HistoryInsight[];
  emptyReason: "none" | "collecting" | "insufficient" | null;
};

export type RoomHistoryStats = {
  unitId: string;
  sampleCount: number;
  avgIndoor: number | null;
  maxIndoor: number | null;
  minIndoor: number | null;
  avgOutdoor: number | null;
  poweredOnMs: number;
  /** Observed compressor-demand duration (not guaranteed motor runtime). */
  compressorDemandMs: number;
  defrostMs: number;
  comfortPct: number | null;
  avgTargetWhileOn: number | null;
  dominantMode: string | null;
  coolingRateCPerHour: number | null;
  warmingRateCPerHour: number | null;
  minutesPerDegreeCool: number | null;
  hottestHourLocal: number | null;
  avgOvernightIndoor: number | null;
  avgIndoorOutdoorDelta: number | null;
  estimateToTargetMinutes: { low: number; high: number } | null;
};

export function rangeToMs(range: HistoryRange) {
  if (range === "24h") return 24 * 60 * 60 * 1000;
  if (range === "7d") return 7 * 24 * 60 * 60 * 1000;
  return 30 * 24 * 60 * 60 * 1000;
}

export function rangeStartIso(range: HistoryRange, now = Date.now()) {
  return new Date(now - rangeToMs(range)).toISOString();
}

function chartBucketMs(range: HistoryRange) {
  if (range === "24h") return 5 * 60 * 1000;
  if (range === "7d") return 30 * 60 * 1000;
  return 2 * 60 * 60 * 1000;
}

function bucketReadings(
  readings: ClimateReadingPoint[],
  bucketMs: number,
  keyFn: (reading: ClimateReadingPoint, bucketStart: number) => string,
): ClimateReadingPoint[] {
  const buckets = new Map<string, ClimateReadingPoint[]>();

  for (const reading of readings) {
    const t = Date.parse(reading.recordedAt);
    if (!Number.isFinite(t)) continue;
    const bucketStart = Math.floor(t / bucketMs) * bucketMs;
    const key = keyFn(reading, bucketStart);
    const list = buckets.get(key) ?? [];
    list.push(reading);
    buckets.set(key, list);
  }

  const out: ClimateReadingPoint[] = [];
  for (const [key, list] of buckets) {
    const parts = key.split(":");
    const unitId = parts[0] === "house" ? "house" : parts[0];
    const bucketStart = Number(parts[parts.length - 1]);
    const indoor = avgNullable(list.map((r) => r.indoorTemp));
    const outdoor = avgNullable(list.map((r) => r.outdoorTemp));
    const target = avgNullable(list.map((r) => r.targetTemp));
    const powerOn = list.some((r) => r.power);
    const modes = list.map((r) => r.mode).filter(Boolean) as string[];
    out.push({
      unitId,
      recordedAt: new Date(bucketStart).toISOString(),
      indoorTemp: indoor,
      outdoorTemp: outdoor,
      targetTemp: target,
      power: powerOn,
      mode: modes[0] ?? null,
      fan: list[0]?.fan ?? null,
      energyKwh: avgNullable(list.map((r) => r.energyKwh)),
      compressorDemand: list.some((r) => r.compressorDemand === true)
        ? true
        : list.every((r) => r.compressorDemand == null)
          ? null
          : false,
      defrosting: list.some((r) => r.defrosting === true)
        ? true
        : list.every((r) => r.defrosting == null)
          ? null
          : false,
    });
  }

  return out.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
}

/**
 * Aggregate for charting.
 * Keeps per-unit series (needed for room comparison). Longer ranges are bucketed.
 */
export function aggregateForChart(
  readings: ClimateReadingPoint[],
  range: HistoryRange,
): ClimateReadingPoint[] {
  const bucketMs = chartBucketMs(range);
  if (range === "24h" && readings.length <= 400) {
    return [...readings].sort((a, b) =>
      a.recordedAt.localeCompare(b.recordedAt),
    );
  }

  return bucketReadings(
    readings,
    bucketMs,
    (reading, bucketStart) => `${reading.unitId}:${bucketStart}`,
  );
}

/**
 * House overview series: average rooms in each time bucket so the main chart
 * does not zigzag between units.
 */
export function mergeRoomsForOverviewChart(
  readings: ClimateReadingPoint[],
  range: HistoryRange,
): ClimateReadingPoint[] {
  const prepared = aggregateForChart(readings, range);
  const unitIds = new Set(prepared.map((row) => row.unitId));
  if (unitIds.size <= 1) return prepared;

  return bucketReadings(
    prepared,
    chartBucketMs(range),
    (_reading, bucketStart) => `house:${bucketStart}`,
  );
}

/** Contiguous points for one room — safe for SVG path drawing. */
export function pointsForUnit(
  readings: ClimateReadingPoint[],
  unitId: string,
): ClimateReadingPoint[] {
  return readings
    .filter((row) => row.unitId === unitId)
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
}

export function detectCoolingSessions(
  readings: ClimateReadingPoint[],
  options?: { minPoints?: number; minDurationMs?: number },
): CoolingSession[] {
  const minPoints = options?.minPoints ?? 3;
  const minDurationMs = options?.minDurationMs ?? 15 * 60 * 1000;
  const sorted = [...readings].sort((a, b) =>
    a.recordedAt.localeCompare(b.recordedAt),
  );

  const sessions: CoolingSession[] = [];
  let active: ClimateReadingPoint[] = [];

  const flush = () => {
    if (active.length < minPoints) {
      active = [];
      return;
    }
    const start = active[0];
    const end = active[active.length - 1];
    if (start.indoorTemp == null || end.indoorTemp == null) {
      active = [];
      return;
    }
    const durationMs =
      Date.parse(end.recordedAt) - Date.parse(start.recordedAt);
    if (durationMs < minDurationMs) {
      active = [];
      return;
    }
    const deltaC = end.indoorTemp - start.indoorTemp;
    // Cooling session should trend cooler overall
    if (deltaC > -0.3) {
      active = [];
      return;
    }
    const hours = durationMs / 3_600_000;
    sessions.push({
      unitId: start.unitId,
      startAt: start.recordedAt,
      endAt: end.recordedAt,
      startIndoor: start.indoorTemp,
      endIndoor: end.indoorTemp,
      targetTemp: end.targetTemp,
      durationMs,
      deltaC,
      rateCPerHour: hours > 0 ? deltaC / hours : 0,
      estimated: true,
    });
    active = [];
  };

  for (const reading of sorted) {
    const cooling =
      reading.power && (reading.mode === "cool" || reading.mode === "auto");
    if (cooling) {
      active.push(reading);
    } else {
      flush();
    }
  }
  flush();
  return sessions;
}

export function computeRoomStats(
  readings: ClimateReadingPoint[],
  options?: {
    comfort?: ComfortRange;
    currentIndoor?: number | null;
    currentTarget?: number | null;
    currentOutdoor?: number | null;
    timeZone?: string;
  },
): RoomHistoryStats {
  const comfort = options?.comfort ?? DEFAULT_COMFORT_RANGE;
  const timeZone = options?.timeZone ?? "Australia/Perth";
  const unitId = readings[0]?.unitId ?? "unknown";
  const sorted = [...readings].sort((a, b) =>
    a.recordedAt.localeCompare(b.recordedAt),
  );

  const indoors = sorted
    .map((r) => r.indoorTemp)
    .filter((v): v is number => typeof v === "number");
  const outdoors = sorted
    .map((r) => r.outdoorTemp)
    .filter((v): v is number => typeof v === "number");

  let poweredOnMs = 0;
  let compressorDemandMs = 0;
  let defrostMs = 0;
  let comfortSamples = 0;
  let indoorSamples = 0;
  const targetsOn: number[] = [];
  const modeCounts = new Map<string, number>();
  const hourBuckets = new Map<number, number[]>();
  const overnight: number[] = [];
  const deltas: number[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const reading = sorted[i];
    const next = sorted[i + 1];
    const intervalMs = next
      ? Math.min(
          20 * 60 * 1000,
          Math.max(0, Date.parse(next.recordedAt) - Date.parse(reading.recordedAt)),
        )
      : 5 * 60 * 1000;

    if (reading.power) {
      poweredOnMs += intervalMs;
      if (reading.targetTemp != null) targetsOn.push(reading.targetTemp);
      if (reading.mode) {
        modeCounts.set(reading.mode, (modeCounts.get(reading.mode) ?? 0) + 1);
      }
    }
    if (reading.compressorDemand === true) {
      compressorDemandMs += intervalMs;
    }
    if (reading.defrosting === true) {
      defrostMs += intervalMs;
    }

    if (reading.indoorTemp != null) {
      indoorSamples += 1;
      if (
        reading.indoorTemp >= comfort.min &&
        reading.indoorTemp <= comfort.max
      ) {
        comfortSamples += 1;
      }
      const hour = perthHour(reading.recordedAt, timeZone);
      const list = hourBuckets.get(hour) ?? [];
      list.push(reading.indoorTemp);
      hourBuckets.set(hour, list);
      if (hour >= 0 && hour < 6) overnight.push(reading.indoorTemp);
    }

    if (reading.indoorTemp != null && reading.outdoorTemp != null) {
      deltas.push(reading.indoorTemp - reading.outdoorTemp);
    }
  }

  const sessions = detectCoolingSessions(sorted);
  const coolingRates = sessions
    .map((s) => s.rateCPerHour)
    .filter((r) => r < -0.1);
  const coolingRate =
    coolingRates.length >= 2 ? avg(coolingRates) : coolingRates[0] ?? null;

  const warmingRate = computeWarmingRate(sorted);
  const minutesPerDegreeCool =
    coolingRate != null && coolingRate < 0
      ? Math.abs(60 / coolingRate)
      : null;

  let hottestHourLocal: number | null = null;
  let hottestAvg = -Infinity;
  for (const [hour, values] of hourBuckets) {
    const a = avg(values);
    if (a > hottestAvg) {
      hottestAvg = a;
      hottestHourLocal = hour;
    }
  }

  const estimateToTargetMinutes = estimateTimeToTarget(
    sessions,
    options?.currentIndoor ?? null,
    options?.currentTarget ?? null,
    options?.currentOutdoor ?? null,
  );

  let dominantMode: string | null = null;
  let dominantCount = 0;
  for (const [mode, count] of modeCounts) {
    if (count > dominantCount) {
      dominantMode = mode;
      dominantCount = count;
    }
  }

  return {
    unitId,
    sampleCount: sorted.length,
    avgIndoor: indoors.length ? avg(indoors) : null,
    maxIndoor: indoors.length ? Math.max(...indoors) : null,
    minIndoor: indoors.length ? Math.min(...indoors) : null,
    avgOutdoor: outdoors.length ? avg(outdoors) : null,
    poweredOnMs,
    compressorDemandMs,
    defrostMs,
    comfortPct:
      indoorSamples > 0 ? (comfortSamples / indoorSamples) * 100 : null,
    avgTargetWhileOn: targetsOn.length ? avg(targetsOn) : null,
    dominantMode,
    coolingRateCPerHour: coolingRate,
    warmingRateCPerHour: warmingRate,
    minutesPerDegreeCool,
    hottestHourLocal,
    avgOvernightIndoor: overnight.length ? avg(overnight) : null,
    avgIndoorOutdoorDelta: deltas.length ? avg(deltas) : null,
    estimateToTargetMinutes,
  };
}

/**
 * Absolute °C/hour cooling rates from comparable historical sessions.
 * Returns empty when history is insufficient — callers must not invent rates.
 */
export function comparableCoolingRates(
  sessions: CoolingSession[],
  indoor: number,
  target: number,
): number[] {
  const needed = indoor - target;
  if (needed <= 0) return [];
  const comparable = sessions.filter((session) => {
    if (session.deltaC >= -0.3) return false;
    const startGap = session.startIndoor - (session.targetTemp ?? target);
    return startGap >= needed * 0.5 && startGap <= needed * 1.8;
  });
  return comparable
    .map((s) => Math.abs(s.rateCPerHour))
    .filter((r) => r > 0.2);
}

export function buildHistoryInsights(
  statsByUnit: { name: string; stats: RoomHistoryStats }[],
): { id: string; toneBg: string; headline: string; body: string }[] {
  const insights: {
    id: string;
    toneBg: string;
    headline: string;
    body: string;
  }[] = [];

  for (const { name, stats } of statsByUnit) {
    if (stats.sampleCount < 6) continue;

    if (stats.hottestHourLocal != null) {
      insights.push({
        id: `hot-${stats.unitId}`,
        toneBg: "bg-yellow-light",
        headline: `${name} is typically warmest around ${formatHour(stats.hottestHourLocal)}`,
        body: "Based on indoor readings in this period.",
      });
    }

    if (stats.coolingRateCPerHour != null && stats.coolingRateCPerHour < -0.3) {
      const rate = Math.abs(stats.coolingRateCPerHour);
      insights.push({
        id: `cool-rate-${stats.unitId}`,
        toneBg: "bg-lavender-light",
        headline: `${name} cools about ${rate.toFixed(1)}°C per hour`,
        body: "Estimated from past cooling sessions (not compressor runtime).",
      });
    }

    if (stats.comfortPct != null) {
      insights.push({
        id: `comfort-${stats.unitId}`,
        toneBg: "bg-mint-light",
        headline: `${name} was in comfort range ${Math.round(stats.comfortPct)}% of the time`,
        body: `Comfort band ${DEFAULT_COMFORT_RANGE.min}–${DEFAULT_COMFORT_RANGE.max}°C.`,
      });
    }

    if (stats.estimateToTargetMinutes) {
      insights.push({
        id: `eta-${stats.unitId}`,
        toneBg: "bg-yellow-light",
        headline: `About ${stats.estimateToTargetMinutes.low}–${stats.estimateToTargetMinutes.high} min to target in ${name}`,
        body: "Estimate from comparable past cooling sessions.",
      });
    }
  }

  if (statsByUnit.length >= 2) {
    const [a, b] = statsByUnit;
    if (
      a.stats.warmingRateCPerHour != null &&
      b.stats.warmingRateCPerHour != null &&
      Math.abs(a.stats.warmingRateCPerHour - b.stats.warmingRateCPerHour) > 0.3
    ) {
      const faster =
        a.stats.warmingRateCPerHour > b.stats.warmingRateCPerHour ? a : b;
      const slower = faster === a ? b : a;
      insights.push({
        id: "warm-compare",
        toneBg: "bg-lavender-light",
        headline: `${faster.name} warms faster after cooling than ${slower.name}`,
        body: "Compared average warm-up rates after cool sessions.",
      });
    }
  }

  return insights.slice(0, 6);
}

export function formatDurationMs(ms: number) {
  const totalMinutes = Math.max(0, Math.round(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

function estimateTimeToTarget(
  sessions: CoolingSession[],
  indoor: number | null | undefined,
  target: number | null | undefined,
  outdoor: number | null | undefined,
): { low: number; high: number } | null {
  if (indoor == null || target == null || indoor <= target + 0.3) return null;
  const needed = indoor - target;
  if (needed <= 0) return null;

  const comparable = sessions.filter((session) => {
    if (session.deltaC >= -0.3) return false;
    const startGap = session.startIndoor - (session.targetTemp ?? target);
    return startGap >= needed * 0.5 && startGap <= needed * 1.8;
  });

  if (comparable.length < 2) return null;

  const rates = comparable
    .map((s) => Math.abs(s.rateCPerHour))
    .filter((r) => r > 0.2);
  if (rates.length < 2) return null;

  const avgRate = avg(rates);
  // Slight outdoor bias: hotter outside → slower
  const outdoorFactor =
    outdoor != null && outdoor > 30 ? 1.15 : outdoor != null && outdoor < 22 ? 0.9 : 1;
  const hours = (needed / avgRate) * outdoorFactor;
  const minutes = hours * 60;
  const low = Math.max(5, Math.round(minutes * 0.8));
  const high = Math.max(low + 5, Math.round(minutes * 1.25));
  return { low, high };
}

function computeWarmingRate(readings: ClimateReadingPoint[]): number | null {
  const sorted = [...readings].sort((a, b) =>
    a.recordedAt.localeCompare(b.recordedAt),
  );
  const rates: number[] = [];
  let segment: ClimateReadingPoint[] = [];

  const flush = () => {
    if (segment.length < 3) {
      segment = [];
      return;
    }
    const start = segment[0];
    const end = segment[segment.length - 1];
    if (start.indoorTemp == null || end.indoorTemp == null) {
      segment = [];
      return;
    }
    const hours =
      (Date.parse(end.recordedAt) - Date.parse(start.recordedAt)) / 3_600_000;
    if (hours < 0.25) {
      segment = [];
      return;
    }
    const delta = end.indoorTemp - start.indoorTemp;
    if (delta > 0.3) rates.push(delta / hours);
    segment = [];
  };

  for (let i = 0; i < sorted.length; i++) {
    const reading = sorted[i];
    const prev = sorted[i - 1];
    const justOff = prev?.power && !reading.power;
    if (justOff || (!reading.power && segment.length > 0)) {
      if (justOff) {
        flush();
        segment = [reading];
      } else {
        segment.push(reading);
      }
    } else if (!reading.power) {
      segment.push(reading);
    } else {
      flush();
    }
  }
  flush();
  return rates.length ? avg(rates) : null;
}

function perthHour(iso: string, timeZone: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-AU", {
      timeZone,
      hour: "numeric",
      hour12: false,
    }).format(new Date(iso)),
  );
  return Number.isFinite(hour) ? hour % 24 : 0;
}

function formatHour(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return "12am";
  if (h === 12) return "12pm";
  if (h < 12) return `${h}am`;
  return `${h - 12}pm`;
}

function avg(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function avgNullable(values: (number | null)[]) {
  const nums = values.filter((v): v is number => typeof v === "number");
  return nums.length ? avg(nums) : null;
}
