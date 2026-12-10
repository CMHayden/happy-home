/**
 * Discord bot entry — load env before any DB-backed modules.
 * Avoid top-level await (tsx CJS transform does not support it).
 */
import { loadEnv } from "../src/lib/env/load-env";

async function boot() {
  loadEnv();
  process.env.HH_SERVICE_NAME = process.env.HH_SERVICE_NAME ?? "bot";

  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("bot");

  await import("./main");
}

boot().catch((error) => {
  console.error(error);
  process.exit(1);
});
