import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db/client";
import { climateUnitLocks } from "@/lib/db/schema";

const DEFAULT_LEASE_MS = Number(process.env.CLIMATE_COMMAND_LEASE_MS ?? 30_000);

export type CommandLockHandle = {
  unitId: string;
  owner: string;
  purpose: string;
};

function nowIso() {
  return new Date().toISOString();
}

function leaseUntilIso(ms: number) {
  return new Date(Date.now() + ms).toISOString();
}

/**
 * Acquire a short-lived per-unit lease using SQLite (works across processes).
 * Does not hold a write transaction open during device I/O — call release after.
 */
export function acquireUnitCommandLock(
  unitId: string,
  purpose: string,
  options?: { ownerPrefix?: string; leaseMs?: number },
): CommandLockHandle | null {
  const owner = `${options?.ownerPrefix ?? "proc"}:${randomUUID()}`;
  const leaseMs =
    options?.leaseMs && options.leaseMs > 0
      ? options.leaseMs
      : Number.isFinite(DEFAULT_LEASE_MS)
        ? DEFAULT_LEASE_MS
        : 30_000;
  const until = leaseUntilIso(leaseMs);
  const now = nowIso();

  const acquired = db.transaction(() => {
    const existing = db
      .select()
      .from(climateUnitLocks)
      .where(eq(climateUnitLocks.unitId, unitId))
      .get();

    if (existing && existing.leaseUntil > now && existing.owner !== owner) {
      return false;
    }

    if (existing) {
      db.update(climateUnitLocks)
        .set({
          owner,
          purpose,
          leaseUntil: until,
          updatedAt: now,
        })
        .where(eq(climateUnitLocks.unitId, unitId))
        .run();
    } else {
      db.insert(climateUnitLocks)
        .values({
          unitId,
          owner,
          purpose,
          leaseUntil: until,
          updatedAt: now,
        })
        .run();
    }
    return true;
  });

  return acquired ? { unitId, owner, purpose } : null;
}

/** True if this owner still holds a non-expired lease. */
export function stillHoldsUnitCommandLock(handle: CommandLockHandle): boolean {
  const now = nowIso();
  const row = db
    .select()
    .from(climateUnitLocks)
    .where(eq(climateUnitLocks.unitId, handle.unitId))
    .get();
  return Boolean(
    row && row.owner === handle.owner && row.leaseUntil > now,
  );
}

export function releaseUnitCommandLock(handle: CommandLockHandle) {
  const row = db
    .select()
    .from(climateUnitLocks)
    .where(eq(climateUnitLocks.unitId, handle.unitId))
    .get();
  if (!row || row.owner !== handle.owner) return;
  db.delete(climateUnitLocks)
    .where(eq(climateUnitLocks.unitId, handle.unitId))
    .run();
}

type LocalNest = { handle: CommandLockHandle; depth: number };

/** Per-process re-entrancy so multi-step room updates share one lease. */
const localNests = new Map<string, LocalNest>();

/**
 * Run device work under a cross-process lease.
 * Revalidates ownership after the async work. Nested calls in the same
 * process reuse the lease (applyRoomSettings → multiple writes).
 */
export async function withUnitCommandLock<T>(
  unitId: string,
  purpose: string,
  work: (handle: CommandLockHandle) => Promise<T>,
  options?: { ownerPrefix?: string; leaseMs?: number },
): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  const existing = localNests.get(unitId);
  if (existing) {
    existing.depth += 1;
    try {
      const value = await work(existing.handle);
      return { ok: true, value };
    } finally {
      existing.depth -= 1;
      if (existing.depth <= 0) {
        localNests.delete(unitId);
        releaseUnitCommandLock(existing.handle);
      }
    }
  }

  const handle = acquireUnitCommandLock(unitId, purpose, options);
  if (!handle) {
    return {
      ok: false,
      error: `Unit ${unitId} is busy with another command. Try again shortly.`,
    };
  }
  localNests.set(unitId, { handle, depth: 1 });
  try {
    const value = await work(handle);
    if (!stillHoldsUnitCommandLock(handle)) {
      return {
        ok: false,
        error: `Command lease for ${unitId} expired before completion.`,
      };
    }
    return { ok: true, value };
  } finally {
    const nest = localNests.get(unitId);
    if (nest) {
      nest.depth -= 1;
      if (nest.depth <= 0) {
        localNests.delete(unitId);
        releaseUnitCommandLock(handle);
      }
    } else {
      releaseUnitCommandLock(handle);
    }
  }
}
