import { loadEnv } from "../src/lib/env/load-env";

async function main() {
  loadEnv();
  const { getBotHealth } = await import("../src/lib/aircon/bot-health");
  const { closeDatabase } = await import("../src/lib/db/client");

  const health = getBotHealth();
  closeDatabase();

  if (!health.online) {
    console.error("bot offline", health.detail ?? "");
    process.exit(1);
  }
  console.log("bot online", health.lastSeenAt);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
