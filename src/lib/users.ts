import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export function getUsernames(): string[] {
  return db
    .select({ username: users.username })
    .from(users)
    .orderBy(asc(users.username))
    .all()
    .map((user) => user.username);
}

export function getUserByUsername(username: string) {
  return db.select().from(users).where(eq(users.username, username)).get() ?? null;
}

export function getDiscordIdForUsername(username: string) {
  const user = getUserByUsername(username);
  return user?.discordId?.trim() || null;
}

export function parseDiscordId(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const mention = trimmed.match(/^<@!?(\d{17,20})>$/);
  if (mention?.[1]) return mention[1];

  if (/^\d{17,20}$/.test(trimmed)) return trimmed;

  return null;
}

export function updateDiscordId(username: string, discordId: string | null) {
  db.update(users)
    .set({ discordId })
    .where(eq(users.username, username))
    .run();
}
