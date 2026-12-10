import { describe, expect, it } from "vitest";
import {
  formatExpiryLocal,
  formatMinutesLabel,
  formatRemaining,
  remainingMs,
} from "@/lib/aircon/timer-types";

describe("timer formatting", () => {
  it("computes remaining time from absolute expiry", () => {
    const now = Date.parse("2026-06-10T02:00:00.000Z");
    const expiresAt = "2026-06-10T03:24:00.000Z";
    expect(remainingMs(expiresAt, now)).toBe(84 * 60_000);
    expect(formatRemaining(expiresAt, now)).toBe("1h 24m");
  });

  it("formats preset labels", () => {
    expect(formatMinutesLabel(30)).toBe("30m");
    expect(formatMinutesLabel(60)).toBe("1h");
    expect(formatMinutesLabel(120)).toBe("2h");
  });

  it("formats Perth local expiry", () => {
    const label = formatExpiryLocal("2026-06-10T14:45:00.000Z");
    expect(label.length).toBeGreaterThan(0);
    expect(label).toMatch(/\d/);
  });
});
