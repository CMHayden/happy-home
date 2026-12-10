/**
 * Background climate service:
 * - History snapshots ~ every 5 minutes
 * - Timer + schedule execution ~ every 15 seconds
 * - Automation evaluation ~ every 60 seconds
 *
 * Dev / prod: run alongside Next — `npm run climate:worker`
 * Avoid top-level await (tsx CJS transform does not support it).
 */
import { loadEnv } from "../src/lib/env/load-env";

async function boot() {
  loadEnv();
  process.env.HH_SERVICE_NAME = process.env.HH_SERVICE_NAME ?? "worker";

  const { assertEnv } = await import("../src/lib/env/validate");
  assertEnv("worker");

  const { createLogger } = await import("../src/lib/logger");
  const { closeDatabase } = await import("../src/lib/db/client");
  const { processAutomations } = await import(
    "../src/lib/aircon/automation-engine"
  );
  const { recordClimateSnapshots } = await import("../src/lib/aircon/history");
  const { processDueSchedules } = await import(
    "../src/lib/aircon/schedule-engine"
  );
  const { processDueTimers } = await import("../src/lib/aircon/timers");
  const { touchWorkerHealth } = await import("../src/lib/aircon/worker-health");

  const log = createLogger("climate-worker");

  const HISTORY_MS = Number(process.env.CLIMATE_POLL_MS ?? 5 * 60 * 1000);
  const TIMER_MS = Number(process.env.CLIMATE_TIMER_MS ?? 15_000);
  const AUTOMATION_MS = Number(process.env.CLIMATE_AUTOMATION_MS ?? 60_000);
  const HEARTBEAT_MS = Number(process.env.CLIMATE_HEARTBEAT_MS ?? 30_000);
  const SHUTDOWN_TIMEOUT_MS = Number(
    process.env.CLIMATE_SHUTDOWN_TIMEOUT_MS ?? 20_000,
  );

  let shuttingDown = false;
  let historyRunning = false;
  let timerRunning = false;
  let automationRunning = false;
  let inFlight = 0;

  const intervals: NodeJS.Timeout[] = [];

  async function track<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (shuttingDown) return undefined;
    inFlight += 1;
    try {
      return await fn();
    } finally {
      inFlight -= 1;
    }
  }

  async function historyTick() {
    if (shuttingDown || historyRunning) return;
    historyRunning = true;
    await track(async () => {
      try {
        const result = await recordClimateSnapshots();
        const now = new Date().toISOString();
        const skipDetail =
          result.skippedIds.length > 0
            ? ` (${result.skippedIds.join(", ")})`
            : "";
        touchWorkerHealth({
          lastHistoryAt: now,
          detail: `history recorded=${result.recorded} skipped=${result.skipped}${skipDetail}`,
        });
        if (result.skipped > 0 || result.recorded > 0) {
          log.info("history", {
            recorded: result.recorded,
            skipped: result.skipped,
            skippedIds: result.skippedIds,
          });
        }
      } catch (error) {
        log.error("history_failed", error);
        touchWorkerHealth({
          detail: `history error: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    });
    historyRunning = false;
  }

  async function timerTick() {
    if (shuttingDown || timerRunning) return;
    timerRunning = true;
    await track(async () => {
      try {
        const timers = await processDueTimers();
        const schedules = await processDueSchedules();
        const now = new Date().toISOString();
        touchWorkerHealth({
          lastTimerAt: now,
          lastScheduleAt: now,
          detail:
            timers.processed + schedules.processed > 0
              ? `timers=${timers.processed} schedules=${schedules.processed}`
              : undefined,
        });
        if (timers.processed > 0) {
          log.info("timers", {
            processed: timers.processed,
            results: timers.results,
          });
        }
        if (schedules.processed > 0) {
          log.info("schedules", {
            processed: schedules.processed,
            results: schedules.results,
          });
        }
      } catch (error) {
        log.error("timer_schedule_failed", error);
        touchWorkerHealth({
          detail: `timer/schedule error: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    });
    timerRunning = false;
  }

  async function automationTick() {
    if (shuttingDown || automationRunning) return;
    automationRunning = true;
    await track(async () => {
      try {
        const result = await processAutomations();
        const now = new Date().toISOString();
        touchWorkerHealth({
          lastAutomationAt: now,
          detail:
            result.processed > 0
              ? `automations=${result.processed}`
              : undefined,
        });
        if (result.processed > 0) {
          log.info("automations", {
            processed: result.processed,
            results: result.results,
          });
        }
      } catch (error) {
        log.error("automation_failed", error);
        touchWorkerHealth({
          detail: `automation error: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    });
    automationRunning = false;
  }

  function heartbeat() {
    if (shuttingDown) return;
    try {
      touchWorkerHealth({});
    } catch (error) {
      log.error("heartbeat_failed", error);
    }
  }

  async function shutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    log.info("shutdown_begin", { signal });

    for (const id of intervals) clearInterval(id);

    const deadline = Date.now() + SHUTDOWN_TIMEOUT_MS;
    while (inFlight > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }

    try {
      const { db } = await import("../src/lib/db/client");
      const { climateWorkerHealth } = await import("../src/lib/db/schema");
      const { eq } = await import("drizzle-orm");
      const rows = db.select().from(climateWorkerHealth).all();
      const latest = rows.at(-1);
      if (latest) {
        db.update(climateWorkerHealth)
          .set({
            detail: `stopped (${signal})`,
            lastSeenAt: "1970-01-01T00:00:00.000Z",
          })
          .where(eq(climateWorkerHealth.id, latest.id))
          .run();
      }
    } catch (error) {
      log.warn("shutdown_health_update_failed", error);
    }

    closeDatabase();
    log.info("shutdown_complete", { inFlight });
    process.exit(inFlight > 0 ? 1 : 0);
  }

  log.info("start", {
    historyMs: HISTORY_MS,
    timerMs: TIMER_MS,
    automationMs: AUTOMATION_MS,
    heartbeatMs: HEARTBEAT_MS,
  });

  touchWorkerHealth({ detail: "started" });
  intervals.push(setInterval(heartbeat, HEARTBEAT_MS));
  intervals.push(setInterval(() => void historyTick(), HISTORY_MS));
  intervals.push(setInterval(() => void timerTick(), TIMER_MS));
  intervals.push(setInterval(() => void automationTick(), AUTOMATION_MS));

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  void historyTick();
  void timerTick();
  void automationTick();
}

boot().catch((error) => {
  console.error(error);
  process.exit(1);
});
