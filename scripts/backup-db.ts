import { loadEnv } from "../src/lib/env/load-env";

loadEnv();

async function main() {
  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("script");
  const { backupDatabase, pruneBackups } = await import("../src/lib/db/backup");
  const { closeDatabase } = await import("../src/lib/db/client");

  const result = await backupDatabase({ label: "manual" });
  console.log(`Backup written: ${result.path} (${result.bytes} bytes)`);
  const pruned = pruneBackups();
  if (pruned.deleted.length) {
    console.log(`Pruned ${pruned.deleted.length} old backup(s)`);
  }
  closeDatabase();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
