import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { resolveDatabasePath } from "@/lib/db/path";
import * as schema from "./schema";

const BUSY_TIMEOUT_MS = Number(process.env.SQLITE_BUSY_TIMEOUT_MS ?? 5_000);

const resolved = resolveDatabasePath();
fs.mkdirSync(path.dirname(resolved), { recursive: true });

const sqlite = new Database(resolved);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma(
  `busy_timeout = ${Number.isFinite(BUSY_TIMEOUT_MS) ? BUSY_TIMEOUT_MS : 5_000}`,
);
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("synchronous = NORMAL");

export const db = drizzle(sqlite, { schema });

export function getSqlite(): Database.Database {
  return sqlite;
}

export function getDatabasePath(): string {
  return resolved;
}

export function closeDatabase() {
  try {
    sqlite.close();
  } catch {
    // already closed
  }
}
