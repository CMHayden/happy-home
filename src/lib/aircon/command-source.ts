import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { climateCommandSources } from "@/lib/db/schema";

export type CommandSource =
  | "manual"
  | "preset"
  | "schedule"
  | "timer"
  | "automation"
  | "external"
  | "unknown";

export function recordCommandSource(
  unitId: string,
  source: string,
  detail?: string | null,
) {
  const at = new Date().toISOString();
  const existing = db
    .select()
    .from(climateCommandSources)
    .where(eq(climateCommandSources.unitId, unitId))
    .all()[0];

  if (existing) {
    db.update(climateCommandSources)
      .set({ source, detail: detail ?? null, at })
      .where(eq(climateCommandSources.unitId, unitId))
      .run();
    return;
  }

  db.insert(climateCommandSources)
    .values({ unitId, source, detail: detail ?? null, at })
    .run();
}

export function getCommandSources() {
  return db.select().from(climateCommandSources).all();
}

export function getCommandSource(unitId: string) {
  return (
    db
      .select()
      .from(climateCommandSources)
      .where(eq(climateCommandSources.unitId, unitId))
      .all()[0] ?? null
  );
}
