/**
 * Explicit production schema migration step (run before starting services).
 * Applies idempotent patches for new tables; backs up first when a DB exists.
 */
import { loadEnv } from "../src/lib/env/load-env";

loadEnv();

async function main() {
  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("script");

  const fs = await import("node:fs");
  const { resolveDatabasePath } = await import("../src/lib/db/path");
  const dbPath = resolveDatabasePath();
  const existed = fs.existsSync(dbPath);

  const { getSqlite, closeDatabase } = await import("../src/lib/db/client");

  if (existed) {
    const { backupDatabase } = await import("../src/lib/db/backup");
    const backup = await backupDatabase({ label: "pre-migrate" });
    console.log(`Backup: ${backup.path}`);
  }

  const sqlite = getSqlite();
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS climate_unit_locks (
      unit_id TEXT PRIMARY KEY NOT NULL,
      owner TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT '',
      lease_until TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discord_bot_health (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      last_seen_at TEXT NOT NULL,
      detail TEXT
    );
  `);

  console.log(`Schema patches applied to ${dbPath}`);
  closeDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
