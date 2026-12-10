/**
 * Bound climate automation execution log growth.
 * Configure with AUTOMATION_LOG_KEEP_DAYS (default 90). Never touches readings.
 */
import { loadEnv } from "../src/lib/env/load-env";

loadEnv();

async function main() {
  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("script");
  const { getSqlite, closeDatabase } = await import("../src/lib/db/client");

  const keepDays = Number(process.env.AUTOMATION_LOG_KEEP_DAYS ?? 90);
  const cutoff = new Date(
    Date.now() - Math.max(1, keepDays) * 24 * 60 * 60 * 1000,
  ).toISOString();

  const sqlite = getSqlite();
  const result = sqlite
    .prepare(
      `DELETE FROM climate_automation_executions
       WHERE completed_at IS NOT NULL AND completed_at < ?
          OR (completed_at IS NULL AND intended_at < ? AND status IN ('completed','failed','skipped','cancelled'))`,
    )
    .run(cutoff, cutoff);

  console.log(
    `Pruned automation executions older than ${keepDays}d: ${result.changes} row(s)`,
  );
  closeDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
