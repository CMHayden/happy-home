import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildOccurrencesForDate,
  crossesMidnight,
  evaluateDueOccurrence,
  MISSED_START_GRACE_MS,
  nextOccurrence,
  occurrenceKey,
  perthLocalToUtcIso,
  weekdayForLocalDate,
} from "@/lib/aircon/schedule-logic";
import type { ClimateScheduleRecord } from "@/lib/aircon/schedule-types";

function schedule(
  partial: Partial<ClimateScheduleRecord> & {
    id: number;
    days: number[];
    startTime: string;
  },
): ClimateScheduleRecord {
  return {
    id: partial.id,
    name: partial.name ?? "Test",
    description: "",
    enabled: partial.enabled ?? true,
    days: partial.days,
    startTime: partial.startTime,
    endTime: partial.endTime ?? null,
    actionType: partial.actionType ?? "custom",
    presetId: null,
    rooms: [{ unitId: "aircon-1", power: true, mode: "cool", targetTemp: 22 }],
    disabledReason: null,
    createdAt: "",
    updatedAt: "",
  };
}

describe("overnight schedules", () => {
  it("detects midnight crossing", () => {
    expect(crossesMidnight("22:00", "02:00")).toBe(true);
    expect(crossesMidnight("08:30", "17:30")).toBe(false);
  });

  it("keeps end action tied to start local date", () => {
    // Friday = 5
    const friday = "2026-06-12"; // Friday
    expect(weekdayForLocalDate(friday)).toBe(5);
    const occ = buildOccurrencesForDate(
      schedule({
        id: 1,
        days: [5],
        startTime: "22:00",
        endTime: "02:00",
      }),
      friday,
    );
    expect(occ).toHaveLength(2);
    expect(occ[0].actionKind).toBe("start");
    expect(occ[1].actionKind).toBe("end");
    expect(occ[1].startLocalDate).toBe(friday);
    expect(occ[1].parentOccurrenceKey).toBe(occurrenceKey(1, "start", friday));
    expect(occ[1].occurrenceKey).toBe(occurrenceKey(1, "end", friday));
    // End lands on Saturday local
    expect(occ[1].intendedAt).toBe(perthLocalToUtcIso("2026-06-13", "02:00"));
  });
});

describe("nextOccurrence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Thursday 10:00 Perth = Thursday 02:00 UTC
    vi.setSystemTime(new Date("2026-06-11T02:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("finds weekday morning start", () => {
    // Fake now is Thursday 10:00 Perth — today's 08:30 already passed.
    const next = nextOccurrence(
      schedule({
        id: 2,
        days: [1, 2, 3, 4, 5],
        startTime: "08:30",
      }),
    );
    expect(next?.actionKind).toBe("start");
    expect(next?.intendedAt).toBe(perthLocalToUtcIso("2026-06-12", "08:30"));
  });

  it("skips disabled schedules", () => {
    expect(
      nextOccurrence(
        schedule({
          id: 3,
          days: [0, 1, 2, 3, 4, 5, 6],
          startTime: "09:00",
          enabled: false,
        }),
      ),
    ).toBeNull();
  });
});

describe("missed execution policy", () => {
  it("runs start within grace and skips older starts", () => {
    const intendedAt = new Date(Date.now() - 5 * 60_000).toISOString();
    expect(
      evaluateDueOccurrence({
        scheduleId: 1,
        actionKind: "start",
        startLocalDate: "2026-06-10",
        intendedAt,
        occurrenceKey: "1:start:2026-06-10",
        parentOccurrenceKey: null,
      }).action,
    ).toBe("run");

    const old = new Date(
      Date.now() - MISSED_START_GRACE_MS - 60_000,
    ).toISOString();
    const skipped = evaluateDueOccurrence({
      scheduleId: 1,
      actionKind: "start",
      startLocalDate: "2026-06-10",
      intendedAt: old,
      occurrenceKey: "1:start:2026-06-10",
      parentOccurrenceKey: null,
    });
    expect(skipped.action).toBe("skip");
    expect(skipped.reason).toMatch(/grace/i);
  });

  it("allows end catch-up within 2 hours", () => {
    const intendedAt = new Date(Date.now() - 30 * 60_000).toISOString();
    expect(
      evaluateDueOccurrence({
        scheduleId: 1,
        actionKind: "end",
        startLocalDate: "2026-06-10",
        intendedAt,
        occurrenceKey: "1:end:2026-06-10",
        parentOccurrenceKey: "1:start:2026-06-10",
      }).action,
    ).toBe("run");
  });
});

describe("perthLocalToUtcIso", () => {
  it("converts Perth wall time to UTC", () => {
    expect(perthLocalToUtcIso("2026-01-15", "21:30")).toBe(
      "2026-01-15T13:30:00.000Z",
    );
  });
});
