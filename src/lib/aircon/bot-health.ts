import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { discordBotHealth } from "@/lib/db/schema";

const STALE_MS = Number(process.env.DISCORD_BOT_STALE_MS ?? 3 * 60 * 1000);

export type BotHealthStatus = {
  online: boolean;
  lastSeenAt: string | null;
  detail: string | null;
  ageMs: number | null;
};

function latestRow() {
  return (
    db
      .select()
      .from(discordBotHealth)
      .all()
      .sort((a, b) => a.id - b.id)
      .at(-1) ?? null
  );
}

export function touchBotHealth(detail?: string | null) {
  const now = new Date().toISOString();
  const existing = latestRow();
  if (!existing) {
    db.insert(discordBotHealth)
      .values({ lastSeenAt: now, detail: detail ?? null })
      .run();
    return;
  }
  db.update(discordBotHealth)
    .set({
      lastSeenAt: now,
      detail: detail === undefined ? existing.detail : detail,
    })
    .where(eq(discordBotHealth.id, existing.id))
    .run();
}

export function markBotStopped(signal: string) {
  const existing = latestRow();
  if (!existing) return;
  db.update(discordBotHealth)
    .set({
      lastSeenAt: "1970-01-01T00:00:00.000Z",
      detail: `stopped (${signal})`,
    })
    .where(eq(discordBotHealth.id, existing.id))
    .run();
}

export function getBotHealth(): BotHealthStatus {
  const row = latestRow();
  if (!row) {
    return { online: false, lastSeenAt: null, detail: null, ageMs: null };
  }
  const ageMs = Date.now() - Date.parse(row.lastSeenAt);
  const stale = Number.isFinite(STALE_MS) ? STALE_MS : 3 * 60 * 1000;
  return {
    online: Number.isFinite(ageMs) && ageMs <= stale,
    lastSeenAt: row.lastSeenAt,
    detail: row.detail,
    ageMs: Number.isFinite(ageMs) ? ageMs : null,
  };
}
