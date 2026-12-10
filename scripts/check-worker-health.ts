import { loadEnv } from "../src/lib/env/load-env";

async function main() {
  loadEnv();
  const { getWorkerHealth } = await import("../src/lib/aircon/worker-health");
  const { closeDatabase } = await import("../src/lib/db/client");

  const health = getWorkerHealth();
  closeDatabase();

  if (!health.online) {
    console.error("worker offline", health.detail ?? "");
    process.exit(1);
  }
  console.log("worker online", health.lastSeenAt);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
