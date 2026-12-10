import { describe, expect, it } from "vitest";
import { buildClimateSuggestions } from "@/lib/aircon/suggestions";
import type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
import type { AirconUnitStatus } from "@/lib/aircon/types";

const unit = (partial: Partial<AirconUnitStatus> & { id: string; name: string }): AirconUnitStatus => ({
  id: partial.id,
  name: partial.name,
  host: "192.168.1.10",
  online: partial.online ?? true,
  power: partial.power ?? false,
  mode: partial.mode ?? "cool",
  fan: partial.fan ?? "auto",
  targetTemp: partial.targetTemp ?? 22,
  indoorTemp: partial.indoorTemp ?? 24,
  outdoorTemp: partial.outdoorTemp ?? 18,
  energyKwh: null,
  error: null,
  fetchedAt: partial.fetchedAt ?? Date.now(),
  windUd: 0,
  windLr: 0,
  entrust: false,
  compressorDemand: null,
  defrosting: null,
  selfCleanActive: null,
  modelNo: null,
  modelNoRaw: null,
  activity: "unknown",
  lastErrorAt: null,
});

describe("buildClimateSuggestions", () => {
  it("surfaces approaching auto-off timers", () => {
    const timers: ClimateTimerRecord[] = [
      {
        id: 1,
        unitId: "bedroom",
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
        createdAt: new Date().toISOString(),
        status: "pending",
        lastError: null,
        claimedAt: null,
        completedAt: null,
        attemptCount: 0,
      },
    ];
    const suggestions = buildClimateSuggestions(
      [unit({ id: "bedroom", name: "Bedroom", power: true })],
      { timers },
    );
    expect(suggestions.some((row) => row.id.startsWith("timer-soon"))).toBe(
      true,
    );
  });

  it("surfaces failed timer errors", () => {
    const timers: ClimateTimerRecord[] = [
      {
        id: 9,
        unitId: "office",
        expiresAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        status: "failed",
        lastError: "Unit unreachable — timer could not be completed.",
        claimedAt: null,
        completedAt: new Date().toISOString(),
        attemptCount: 3,
      },
    ];
    const suggestions = buildClimateSuggestions(
      [unit({ id: "office", name: "Office" })],
      { timers },
    );
    expect(suggestions[0]?.headline).toContain("timer failed");
  });

  it("suggests natural cooling when outdoor is cooler", () => {
    const suggestions = buildClimateSuggestions([
      unit({
        id: "bedroom",
        name: "Bedroom",
        power: true,
        mode: "cool",
        indoorTemp: 26,
        outdoorTemp: 20,
      }),
    ]);
    expect(suggestions.some((row) => row.id.startsWith("natural-"))).toBe(true);
  });

  it("caps suggestion spam", () => {
    const units = Array.from({ length: 5 }, (_, index) =>
      unit({
        id: `u${index}`,
        name: `Room ${index}`,
        online: false,
        fetchedAt: null,
      }),
    );
    expect(buildClimateSuggestions(units).length).toBeLessThanOrEqual(3);
  });
});
