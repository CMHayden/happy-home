/**
 * Long-running daily backup loop for Compose / systemd.
 * Runs once at start (optional) then at BACKUP_HOUR each day (TZ via process env).
 */
import { loadEnv } from "../src/lib/env/load-env";

loadEnv();

const logPrefix = "[backup-daemon]";

function backupHour(): number {
  const raw = Number(process.env.BACKUP_HOUR ?? 3);
  if (!Number.isFinite(raw)) return 3;
  return Math.min(23, Math.max(0, Math.floor(raw)));
}

function msUntilNextHour(hour: number): number {
  const now = new Date();
  const next = new Date(now.getTime());
  next.setHours(hour, 0, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next.getTime() - now.getTime();
}

async function runOnce() {
  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("script");
  const { backupDatabase, pruneBackups } = await import("../src/lib/db/backup");
  const result = await backupDatabase({ label: "daily" });
  const pruned = pruneBackups();
  console.log(
    `${logPrefix} wrote ${result.path} (${result.bytes} bytes); pruned=${pruned.deleted.length}`,
  );
}

async function main() {
  const hour = backupHour();
  const runOnStart = process.env.BACKUP_RUN_ON_START !== "0";

  console.log(
    `${logPrefix} started; daily at hour=${hour} TZ=${process.env.TZ ?? "system"}`,
  );

  if (runOnStart) {
    try {
      await runOnce();
    } catch (error) {
      console.error(`${logPrefix} initial backup failed`, error);
    }
  }

  for (;;) {
    const waitMs = msUntilNextHour(hour);
    console.log(
      `${logPrefix} sleeping ${Math.round(waitMs / 1000)}s until next backup`,
    );
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    try {
      await runOnce();
    } catch (error) {
      console.error(`${logPrefix} scheduled backup failed`, error);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
