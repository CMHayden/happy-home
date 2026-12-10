import { eq } from "drizzle-orm";
import type { ClimateManualOverride, OverrideMode } from "@/lib/aircon/schedule-types";
import { db } from "@/lib/db/client";
import { climateManualOverrides } from "@/lib/db/schema";

function mapRow(
  row: typeof climateManualOverrides.$inferSelect,
): ClimateManualOverride {
  return {
    unitId: row.unitId,
    mode: row.mode as OverrideMode,
    untilAt: row.untilAt,
    createdAt: row.createdAt,
    source: row.source,
  };
}

export function setManualOverride(
  unitId: string,
  mode: OverrideMode,
  untilAt: string | null,
  source = "manual",
) {
  const createdAt = new Date().toISOString();
  const existing = db
    .select()
    .from(climateManualOverrides)
    .where(eq(climateManualOverrides.unitId, unitId))
    .all()[0];

  if (existing) {
    db.update(climateManualOverrides)
      .set({ mode, untilAt, createdAt, source })
      .where(eq(climateManualOverrides.unitId, unitId))
      .run();
    return;
  }

  db.insert(climateManualOverrides)
    .values({ unitId, mode, untilAt, createdAt, source })
    .run();
}

export function clearManualOverride(unitId: string) {
  db.delete(climateManualOverrides)
    .where(eq(climateManualOverrides.unitId, unitId))
    .run();
}

export function getManualOverride(unitId: string) {
  const row = db
    .select()
    .from(climateManualOverrides)
    .where(eq(climateManualOverrides.unitId, unitId))
    .all()[0];
  return row ? mapRow(row) : null;
}

export function listManualOverrides() {
  return db.select().from(climateManualOverrides).all().map(mapRow);
}

/**
 * Returns true when a scheduled action for this unit should be suppressed.
 * until_next: suppress until a schedule start runs successfully (cleared by engine).
 * duration: suppress until untilAt.
 * until_cleared: suppress until manually cleared.
 */
export function isUnitOverridden(unitId: string, now = Date.now()) {
  const override = getManualOverride(unitId);
  if (!override) return false;

  if (override.mode === "duration") {
    if (!override.untilAt) return false;
    if (Date.parse(override.untilAt) <= now) {
      clearManualOverride(unitId);
      return false;
    }
    return true;
  }

  if (override.mode === "until_cleared") return true;
  // until_next — active until schedule start clears it
  return true;
}

export function clearUntilNextOverrides(unitIds: string[]) {
  for (const unitId of unitIds) {
    const override = getManualOverride(unitId);
    if (override?.mode === "until_next") {
      clearManualOverride(unitId);
    }
  }
}
