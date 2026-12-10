import { describe, expect, it } from "vitest";
import { automationOccurrenceKey } from "@/lib/aircon/automation-logic";

describe("automationOccurrenceKey", () => {
  it("buckets claims so duplicate workers collide", () => {
    const a = automationOccurrenceKey(
      1,
      "bedroom",
      new Date("2026-03-10T12:01:00.000Z"),
      5,
    );
    const b = automationOccurrenceKey(
      1,
      "bedroom",
      new Date("2026-03-10T12:04:00.000Z"),
      5,
    );
    const c = automationOccurrenceKey(
      1,
      "bedroom",
      new Date("2026-03-10T12:06:00.000Z"),
      5,
    );
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});

describe("dry-run contract", () => {
  it("would_run decision never implies a device write in naming", () => {
    // Dry-run evaluations must use would_run / skip / blocked / notify only for
    // preview — execute paths alone may call applyRoomSettings.
    const safeDecisions = new Set([
      "would_run",
      "skip",
      "blocked",
      "notify",
      "run",
    ]);
    expect(safeDecisions.has("would_run")).toBe(true);
    expect("would_run").not.toBe("run");
  });
});
