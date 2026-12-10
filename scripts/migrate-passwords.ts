/**
 * Idempotent upgrade of plaintext passwords → scrypt.
 * Backs up the DB first via SQLite backup API.
 *
 * Usage: npx tsx scripts/migrate-passwords.ts
 */
import { loadEnv } from "../src/lib/env/load-env";

loadEnv();

async function main() {
  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("script");

  const { backupDatabase } = await import("../src/lib/db/backup");
  const { closeDatabase, getSqlite } = await import("../src/lib/db/client");
  const { hashPassword, isPasswordHashed } = await import("../src/lib/passwords");
  const { createLogger } = await import("../src/lib/logger");

  const log = createLogger("migrate-passwords");
  const backup = await backupDatabase({ label: "pre-password-migrate" });
  log.info("backup", { path: backup.path });

  const sqlite = getSqlite();
  const rows = sqlite
    .prepare("SELECT id, username, password FROM users")
    .all() as { id: number; username: string; password: string }[];

  let upgraded = 0;
  let already = 0;
  const update = sqlite.prepare("UPDATE users SET password = ? WHERE id = ?");

  const tx = sqlite.transaction(() => {
    for (const row of rows) {
      if (isPasswordHashed(row.password)) {
        already += 1;
        continue;
      }
      // Legacy plaintext — rehash using the stored plaintext value.
      update.run(hashPassword(row.password), row.id);
      upgraded += 1;
      log.info("upgraded_user", { id: row.id, username: row.username });
    }
  });
  tx();

  log.info("done", { upgraded, alreadyHashed: already, total: rows.length });
  closeDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
