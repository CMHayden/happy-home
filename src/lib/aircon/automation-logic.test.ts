import { describe, expect, it } from "vitest";
import {
  computeAdaptiveStart,
  cooldownElapsed,
  estimateCoolingDuration,
  evaluateThresholdArming,
  formatAutomationSummary,
  isWithinDayWindow,
  perthLocalToUtcIso,
  readingIsFresh,
  weatherIsFresh,
} from "@/lib/aircon/automation-logic";

describe("evaluateThresholdArming", () => {
  it("fires once above threshold then disarms until hysteresis recovery", () => {
    const fire = evaluateThresholdArming({
      comparator: "above",
      thresholdC: 28,
      hysteresisC: 1,
      indoorC: 28.5,
      armed: true,
    });
    expect(fire.shouldFire).toBe(true);
    expect(fire.nextArmed).toBe(false);

    const stillHot = evaluateThresholdArming({
      comparator: "above",
      thresholdC: 28,
      hysteresisC: 1,
      indoorC: 28.2,
      armed: false,
    });
    expect(stillHot.shouldFire).toBe(false);
    expect(stillHot.nextArmed).toBe(false);

    const recovered = evaluateThresholdArming({
      comparator: "above",
      thresholdC: 28,
      hysteresisC: 1,
      indoorC: 26.5,
      armed: false,
    });
    expect(recovered.shouldFire).toBe(false);
    expect(recovered.nextArmed).toBe(true);
  });

  it("supports below comparator with hysteresis", () => {
    const fire = evaluateThresholdArming({
      comparator: "below",
      thresholdC: 18,
      hysteresisC: 1,
      indoorC: 17,
      armed: true,
    });
    expect(fire.shouldFire).toBe(true);
    expect(fire.nextArmed).toBe(false);

    const rearm = evaluateThresholdArming({
      comparator: "below",
      thresholdC: 18,
      hysteresisC: 1,
      indoorC: 19.5,
      armed: false,
    });
    expect(rearm.nextArmed).toBe(true);
  });
});

describe("cooldownElapsed", () => {
  it("blocks until cooldown passes", () => {
    const now = new Date("2026-03-10T12:00:00.000Z");
    expect(
      cooldownElapsed(
        new Date("2026-03-10T11:30:00.000Z").toISOString(),
        60,
        now,
      ),
    ).toBe(false);
    expect(
      cooldownElapsed(
        new Date("2026-03-10T10:30:00.000Z").toISOString(),
        60,
        now,
      ),
    ).toBe(true);
    expect(cooldownElapsed(null, 60, now)).toBe(true);
  });
});

describe("estimateCoolingDuration", () => {
  it("returns null without enough comparable rates", () => {
    expect(
      estimateCoolingDuration({
        indoorC: 28,
        targetC: 22,
        ratesCPerHour: [1.2],
      }),
    ).toBeNull();
  });

  it("never invents a duration and reports confidence", () => {
    const estimate = estimateCoolingDuration({
      indoorC: 28,
      targetC: 22,
      outdoorC: 32,
      ratesCPerHour: [2, 2.2, 1.8],
      bufferMinutes: 10,
    });
    expect(estimate).not.toBeNull();
    expect(estimate!.midMinutes).toBeGreaterThan(0);
    expect(estimate!.confidence).toBe("medium");
  });

  it("reports already-at-target as zero minutes", () => {
    const estimate = estimateCoolingDuration({
      indoorC: 22,
      targetC: 22,
      ratesCPerHour: [],
    });
    expect(estimate?.midMinutes).toBe(0);
  });
});

describe("computeAdaptiveStart", () => {
  it("uses fallback when history is missing", () => {
    const now = new Date("2026-03-10T10:00:00.000Z"); // 18:00 Perth
    const result = computeAdaptiveStart({
      now,
      readyTime: "22:30",
      earliestStart: "20:00",
      latestStart: "22:00",
      estimate: null,
      fallbackStart: "21:30",
      committedStartAt: null,
    });
    expect(result.useFallback).toBe(true);
    expect(result.predictedStartAt).toBeTruthy();
    expect(result.skipped).toBe(false);
  });

  it("skips when no estimate and no fallback", () => {
    const now = new Date("2026-03-10T10:00:00.000Z");
    const result = computeAdaptiveStart({
      now,
      readyTime: "22:30",
      earliestStart: "20:00",
      latestStart: "22:00",
      estimate: null,
      fallbackStart: null,
      committedStartAt: null,
    });
    expect(result.skipped).toBe(true);
    expect(result.predictedStartAt).toBeNull();
  });

  it("keeps committed start inside stable planning window", () => {
    const now = new Date("2026-03-10T12:00:00.000Z"); // 20:00 Perth
    const committed = perthLocalToUtcIso("2026-03-10", "20:10");
    const estimate = estimateCoolingDuration({
      indoorC: 28,
      targetC: 22,
      ratesCPerHour: [2, 2, 2, 2],
      bufferMinutes: 0,
    });
    const result = computeAdaptiveStart({
      now,
      readyTime: "22:30",
      earliestStart: "20:00",
      latestStart: "22:00",
      estimate,
      fallbackStart: "21:00",
      committedStartAt: committed,
      commitLockMinutes: 30,
    });
    expect(result.predictedStartAt).toBe(committed);
  });
});

describe("windows and freshness", () => {
  it("respects weekday windows", () => {
    // 2026-03-10 is Tuesday Perth evening
    const tue = new Date("2026-03-10T02:00:00.000Z");
    expect(
      isWithinDayWindow(
        { days: [1, 2, 3, 4, 5], timeStart: "08:00", timeEnd: "18:00" },
        tue,
      ),
    ).toBe(true);
    expect(
      isWithinDayWindow({ days: [0, 6], timeStart: null, timeEnd: null }, tue),
    ).toBe(false);
  });

  it("detects stale readings and weather", () => {
    const now = new Date("2026-03-10T12:00:00.000Z");
    expect(readingIsFresh(now.toISOString(), now, 15 * 60_000)).toBe(true);
    expect(
      readingIsFresh(
        new Date(now.getTime() - 20 * 60_000).toISOString(),
        now,
        15 * 60_000,
      ),
    ).toBe(false);
    expect(
      weatherIsFresh(
        new Date(now.getTime() - 4 * 60 * 60_000).toISOString(),
        now,
      ),
    ).toBe(false);
  });
});

describe("formatAutomationSummary", () => {
  it("builds a readable threshold summary", () => {
    const text = formatAutomationSummary({
      triggerType: "threshold",
      config: {
        unitIds: ["office"],
        days: [1, 2, 3, 4, 5],
        timeStart: "08:00",
        timeEnd: "18:00",
        thresholdC: 27,
        comparator: "above",
        cooldownMinutes: 60,
        action: { type: "cool", targetTemp: 23, fan: "auto" },
      },
      roomNames: { office: "office" },
    });
    expect(text).toContain("weekdays");
    expect(text).toContain("27°C");
    expect(text).toContain("23°C");
    expect(text).toContain("60 minutes");
  });
});
