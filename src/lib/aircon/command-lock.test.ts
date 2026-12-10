import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("command-lock", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "hh-lock-"));
    process.env.DATABASE_URL = path.join(dir, "test.db");
    vi.resetModules();
  });

  afterEach(async () => {
    try {
      const { closeDatabase } = await import("@/lib/db/client");
      closeDatabase();
    } catch {
      // ignore
    }
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it("serialises leases and recovers expired ones", async () => {
    const { getSqlite } = await import("@/lib/db/client");
    const sqlite = getSqlite();
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS climate_unit_locks (
        unit_id TEXT PRIMARY KEY NOT NULL,
        owner TEXT NOT NULL,
        purpose TEXT NOT NULL DEFAULT '',
        lease_until TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const {
      acquireUnitCommandLock,
      releaseUnitCommandLock,
      stillHoldsUnitCommandLock,
    } = await import("@/lib/aircon/command-lock");

    const first = acquireUnitCommandLock("aircon-1", "test", {
      ownerPrefix: "t1",
      leaseMs: 60_000,
    });
    expect(first).not.toBeNull();

    const blocked = acquireUnitCommandLock("aircon-1", "test", {
      ownerPrefix: "t2",
      leaseMs: 60_000,
    });
    expect(blocked).toBeNull();
    expect(stillHoldsUnitCommandLock(first!)).toBe(true);
    releaseUnitCommandLock(first!);

    const second = acquireUnitCommandLock("aircon-1", "test", {
      ownerPrefix: "t2",
      leaseMs: 60_000,
    });
    expect(second).not.toBeNull();

    sqlite
      .prepare(
        `UPDATE climate_unit_locks SET lease_until = ? WHERE unit_id = ?`,
      )
      .run("2000-01-01T00:00:00.000Z", "aircon-1");

    const stolen = acquireUnitCommandLock("aircon-1", "recover", {
      ownerPrefix: "t3",
      leaseMs: 60_000,
    });
    expect(stolen).not.toBeNull();
    releaseUnitCommandLock(stolen!);
  });
});
