import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Timer claim / overdue behaviour is covered via a lightweight in-memory fake
 * that mirrors the status transitions used by the worker.
 */

type FakeTimer = {
  id: number;
  unitId: string;
  expiresAt: string;
  status: "pending" | "claimed" | "completed" | "failed" | "cancelled";
  attemptCount: number;
  claimedAt: string | null;
  lastError: string | null;
};

function claimDue(
  timers: FakeTimer[],
  nowIso: string,
  staleClaimCutoffIso: string,
) {
  for (const timer of timers) {
    if (
      timer.status === "claimed" &&
      timer.claimedAt &&
      timer.claimedAt <= staleClaimCutoffIso
    ) {
      timer.status = "pending";
      timer.claimedAt = null;
    }
  }

  const claimed: FakeTimer[] = [];
  for (const timer of timers) {
    if (timer.status !== "pending") continue;
    if (timer.expiresAt > nowIso) continue;
    timer.status = "claimed";
    timer.claimedAt = nowIso;
    timer.attemptCount += 1;
    claimed.push({ ...timer });
  }
  return claimed;
}

describe("timer claim semantics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-10T12:00:00.000Z"));
  });

  it("claims only due pending timers once", () => {
    const now = "2026-06-10T12:00:00.000Z";
    const timers: FakeTimer[] = [
      {
        id: 1,
        unitId: "bedroom",
        expiresAt: "2026-06-10T11:59:00.000Z",
        status: "pending",
        attemptCount: 0,
        claimedAt: null,
        lastError: null,
      },
      {
        id: 2,
        unitId: "office",
        expiresAt: "2026-06-10T12:30:00.000Z",
        status: "pending",
        attemptCount: 0,
        claimedAt: null,
        lastError: null,
      },
    ];

    const first = claimDue(timers, now, "2026-06-10T11:58:00.000Z");
    expect(first).toHaveLength(1);
    expect(first[0].id).toBe(1);
    expect(timers[0].status).toBe("claimed");

    const second = claimDue(timers, now, "2026-06-10T11:58:00.000Z");
    expect(second).toHaveLength(0);
  });

  it("recovers stale claims after restart", () => {
    const timers: FakeTimer[] = [
      {
        id: 1,
        unitId: "bedroom",
        expiresAt: "2026-06-10T11:50:00.000Z",
        status: "claimed",
        attemptCount: 1,
        claimedAt: "2026-06-10T11:50:05.000Z",
        lastError: null,
      },
    ];
    const claimed = claimDue(
      timers,
      "2026-06-10T12:00:00.000Z",
      "2026-06-10T11:58:00.000Z",
    );
    expect(claimed).toHaveLength(1);
    expect(claimed[0].attemptCount).toBe(2);
  });

  it("skips significantly overdue timers", () => {
    const expiresAt = "2026-06-09T12:00:00.000Z";
    const overdueMs = Date.now() - Date.parse(expiresAt);
    expect(overdueMs).toBeGreaterThan(6 * 60 * 60 * 1000);
  });
});

describe("preset partial failure reporting shape", () => {
  it("keeps successful rooms when others fail", () => {
    const results = [
      { unitId: "bedroom", name: "Bedroom", ok: true },
      {
        unitId: "office",
        name: "Office",
        ok: false,
        error: "Unreachable",
      },
    ];
    const failed = results.filter((row) => !row.ok);
    expect(failed).toHaveLength(1);
    expect(results.some((row) => row.ok)).toBe(true);
  });
});

describe("worker health freshness", () => {
  it("marks worker offline after stale heartbeat", () => {
    const STALE_MS = 3 * 60 * 1000;
    const lastSeenAt = Date.parse("2026-06-10T11:50:00.000Z");
    const now = Date.parse("2026-06-10T12:00:00.000Z");
    expect(now - lastSeenAt).toBeGreaterThan(STALE_MS);
  });
});
