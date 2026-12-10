import { describe, expect, it } from "vitest";
import {
  aggregateForChart,
  buildHistoryInsights,
  computeRoomStats,
  DEFAULT_COMFORT_RANGE,
  detectCoolingSessions,
  formatDurationMs,
  mergeRoomsForOverviewChart,
  pointsForUnit,
  rangeStartIso,
  type ClimateReadingPoint,
} from "@/lib/aircon/analytics";

function point(
  partial: Partial<ClimateReadingPoint> & {
    recordedAt: string;
    unitId?: string;
  },
): ClimateReadingPoint {
  return {
    unitId: partial.unitId ?? "bedroom",
    recordedAt: partial.recordedAt,
    indoorTemp: partial.indoorTemp ?? null,
    outdoorTemp: partial.outdoorTemp ?? null,
    targetTemp: partial.targetTemp ?? null,
    power: partial.power ?? false,
    mode: partial.mode ?? null,
    fan: partial.fan ?? null,
    energyKwh: partial.energyKwh ?? null,
    compressorDemand: partial.compressorDemand,
    defrosting: partial.defrosting,
  };
}

describe("rangeStartIso", () => {
  it("supports 24h / 7d / 30d windows", () => {
    const now = Date.parse("2026-06-10T12:00:00.000Z");
    expect(rangeStartIso("24h", now)).toBe("2026-06-09T12:00:00.000Z");
    expect(rangeStartIso("7d", now)).toBe("2026-06-03T12:00:00.000Z");
    expect(rangeStartIso("30d", now)).toBe("2026-05-11T12:00:00.000Z");
  });
});

describe("aggregateForChart", () => {
  it("keeps 24h points unsorted-safe and ordered", () => {
    const readings = [
      point({ recordedAt: "2026-06-10T02:00:00.000Z", indoorTemp: 24 }),
      point({ recordedAt: "2026-06-10T01:00:00.000Z", indoorTemp: 25 }),
    ];
    const out = aggregateForChart(readings, "24h");
    expect(out.map((row) => row.recordedAt)).toEqual([
      "2026-06-10T01:00:00.000Z",
      "2026-06-10T02:00:00.000Z",
    ]);
  });

  it("buckets longer ranges without inventing temps", () => {
    const readings = Array.from({ length: 500 }, (_, index) =>
      point({
        recordedAt: new Date(
          Date.parse("2026-06-01T00:00:00.000Z") + index * 60 * 60 * 1000,
        ).toISOString(),
        indoorTemp: index % 7 === 0 ? null : 20 + (index % 5),
        unitId: "bedroom",
      }),
    );
    const out = aggregateForChart(readings, "30d");
    expect(out.length).toBeLessThan(readings.length);
    expect(out.every((row) => row.indoorTemp == null || Number.isFinite(row.indoorTemp))).toBe(
      true,
    );
  });
});

describe("mergeRoomsForOverviewChart", () => {
  it("averages interleaved rooms into one smooth series", () => {
    const readings = [
      point({
        unitId: "bedroom",
        recordedAt: "2026-06-10T01:00:00.000Z",
        indoorTemp: 28,
      }),
      point({
        unitId: "office",
        recordedAt: "2026-06-10T01:00:00.000Z",
        indoorTemp: 24,
      }),
      point({
        unitId: "bedroom",
        recordedAt: "2026-06-10T01:05:00.000Z",
        indoorTemp: 27,
      }),
      point({
        unitId: "office",
        recordedAt: "2026-06-10T01:05:00.000Z",
        indoorTemp: 23,
      }),
    ];
    const out = mergeRoomsForOverviewChart(readings, "24h");
    expect(out).toHaveLength(2);
    expect(out.every((row) => row.unitId === "house")).toBe(true);
    expect(out[0].indoorTemp).toBe(26);
    expect(out[1].indoorTemp).toBe(25);
  });
});

describe("pointsForUnit", () => {
  it("returns only one room in time order", () => {
    const readings = [
      point({
        unitId: "office",
        recordedAt: "2026-06-10T01:05:00.000Z",
        indoorTemp: 23,
      }),
      point({
        unitId: "bedroom",
        recordedAt: "2026-06-10T01:00:00.000Z",
        indoorTemp: 28,
      }),
      point({
        unitId: "bedroom",
        recordedAt: "2026-06-10T01:05:00.000Z",
        indoorTemp: 27,
      }),
    ];
    expect(pointsForUnit(readings, "bedroom").map((r) => r.indoorTemp)).toEqual([
      28, 27,
    ]);
  });
});

describe("detectCoolingSessions", () => {
  it("detects estimated cooling sessions and skips short/noisy ones", () => {
    const base = Date.parse("2026-06-10T01:00:00.000Z");
    const cool = Array.from({ length: 6 }, (_, index) =>
      point({
        recordedAt: new Date(base + index * 10 * 60 * 1000).toISOString(),
        indoorTemp: 28 - index * 0.5,
        targetTemp: 22,
        power: true,
        mode: "cool",
      }),
    );
    const off = point({
      recordedAt: new Date(base + 70 * 60 * 1000).toISOString(),
      indoorTemp: 25,
      power: false,
      mode: "cool",
    });
    const sessions = detectCoolingSessions([...cool, off]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].estimated).toBe(true);
    expect(sessions[0].deltaC).toBeLessThan(0);
  });

  it("ignores heat mode powered-on stretches", () => {
    const base = Date.parse("2026-06-10T01:00:00.000Z");
    const heat = Array.from({ length: 6 }, (_, index) =>
      point({
        recordedAt: new Date(base + index * 10 * 60 * 1000).toISOString(),
        indoorTemp: 18 + index,
        power: true,
        mode: "heat",
      }),
    );
    expect(detectCoolingSessions(heat)).toHaveLength(0);
  });
});

describe("computeRoomStats", () => {
  it("handles irregular intervals and comfort range", () => {
    const readings = [
      point({
        recordedAt: "2026-06-10T00:00:00.000Z",
        indoorTemp: 24,
        outdoorTemp: 20,
        power: true,
        mode: "cool",
        targetTemp: 22,
      }),
      point({
        recordedAt: "2026-06-10T00:20:00.000Z",
        indoorTemp: 23,
        outdoorTemp: 20,
        power: true,
        mode: "cool",
        targetTemp: 22,
      }),
      // gap — capped contribution
      point({
        recordedAt: "2026-06-10T02:00:00.000Z",
        indoorTemp: 27,
        outdoorTemp: 22,
        power: false,
        mode: "cool",
      }),
      point({
        recordedAt: "2026-06-10T02:05:00.000Z",
        indoorTemp: 26,
        outdoorTemp: 22,
        power: false,
      }),
    ];

    const stats = computeRoomStats(readings, {
      comfort: DEFAULT_COMFORT_RANGE,
    });
    expect(stats.sampleCount).toBe(4);
    expect(stats.avgIndoor).toBeCloseTo(25, 0);
    expect(stats.maxIndoor).toBe(27);
    expect(stats.minIndoor).toBe(23);
    expect(stats.comfortPct).toBeGreaterThan(0);
    expect(stats.comfortPct).toBeLessThan(100);
    expect(stats.poweredOnMs).toBeGreaterThan(0);
    expect(stats.poweredOnMs).toBeLessThanOrEqual(40 * 60 * 1000);
    expect(stats.dominantMode).toBe("cool");
    expect(stats.avgTargetWhileOn).toBe(22);
  });

  it("returns nulls when history is insufficient for rates", () => {
    const stats = computeRoomStats([
      point({
        recordedAt: "2026-06-10T00:00:00.000Z",
        indoorTemp: 24,
        power: false,
      }),
    ]);
    expect(stats.coolingRateCPerHour).toBeNull();
    expect(stats.estimateToTargetMinutes).toBeNull();
    expect(stats.compressorDemandMs).toBe(0);
  });

  it("accumulates observed compressor demand without inventing null history", () => {
    const stats = computeRoomStats([
      point({
        recordedAt: "2026-06-10T00:00:00.000Z",
        power: true,
        compressorDemand: true,
      }),
      point({
        recordedAt: "2026-06-10T00:05:00.000Z",
        power: true,
        compressorDemand: null,
      }),
      point({
        recordedAt: "2026-06-10T00:10:00.000Z",
        power: true,
        compressorDemand: false,
      }),
    ]);
    expect(stats.compressorDemandMs).toBe(5 * 60 * 1000);
  });
});

describe("buildHistoryInsights", () => {
  it("only emits insights from real stats", () => {
    const insights = buildHistoryInsights([
      {
        name: "Bedroom",
        stats: {
          unitId: "bedroom",
          sampleCount: 20,
          avgIndoor: 25,
          maxIndoor: 29,
          minIndoor: 22,
          avgOutdoor: 18,
          poweredOnMs: 3_600_000,
          compressorDemandMs: 2_400_000,
          defrostMs: 0,
          comfortPct: 76,
          avgTargetWhileOn: 22,
          dominantMode: "cool",
          coolingRateCPerHour: -2,
          warmingRateCPerHour: 1.2,
          minutesPerDegreeCool: 30,
          hottestHourLocal: 16,
          avgOvernightIndoor: 23,
          avgIndoorOutdoorDelta: 7,
          estimateToTargetMinutes: { low: 35, high: 50 },
        },
      },
    ]);
    expect(insights.length).toBeGreaterThan(0);
    expect(insights.some((row) => row.headline.includes("4pm"))).toBe(true);
    expect(insights.some((row) => row.headline.includes("76%"))).toBe(true);
  });
});

describe("formatDurationMs", () => {
  it("formats hours and minutes", () => {
    expect(formatDurationMs(0)).toBe("0m");
    expect(formatDurationMs(90 * 60_000)).toBe("1h 30m");
    expect(formatDurationMs(120 * 60_000)).toBe("2h");
  });
});
