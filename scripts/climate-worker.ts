/**
 * Background climate service:
 * - History snapshots ~ every 5 minutes
 * - Timer + schedule execution ~ every 15 seconds
 * - Automation evaluation ~ every 60 seconds
 *
 * Dev / prod: run alongside Next — `npm run climate:worker`
 */
import { config as loadEnv } from "dotenv";
import { processAutomations } from "../src/lib/aircon/automation-engine";
import { recordClimateSnapshots } from "../src/lib/aircon/history";
import { processDueSchedules } from "../src/lib/aircon/schedule-engine";
import { processDueTimers } from "../src/lib/aircon/timers";
import { touchWorkerHealth } from "../src/lib/aircon/worker-health";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

const HISTORY_MS = Number(process.env.CLIMATE_POLL_MS ?? 5 * 60 * 1000);
const TIMER_MS = Number(process.env.CLIMATE_TIMER_MS ?? 15_000);
const AUTOMATION_MS = Number(process.env.CLIMATE_AUTOMATION_MS ?? 60_000);
/** Keep diagnostics "online" even when a poll is slow or hung. */
const HEARTBEAT_MS = Number(process.env.CLIMATE_HEARTBEAT_MS ?? 30_000);

let shuttingDown = false;

async function historyTick() {
  if (shuttingDown) return;
  try {
    const result = await recordClimateSnapshots();
    const now = new Date().toISOString();
    touchWorkerHealth({
      lastHistoryAt: now,
      detail: `history recorded=${result.recorded} skipped=${result.skipped}`,
    });
    console.log(
      `[climate-worker] history recorded=${result.recorded} skipped=${result.skipped}`,
    );
  } catch (error) {
    console.error("[climate-worker] history failed", error);
    touchWorkerHealth({
      detail: `history error: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

async function timerTick() {
  if (shuttingDown) return;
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
      console.log(`[climate-worker] timers processed=${timers.processed}`, timers.results);
    }
    if (schedules.processed > 0) {
      console.log(
        `[climate-worker] schedules processed=${schedules.processed}`,
        schedules.results,
      );
    }
  } catch (error) {
    console.error("[climate-worker] timer/schedule failed", error);
    touchWorkerHealth({
      detail: `timer/schedule error: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

async function automationTick() {
  if (shuttingDown) return;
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
      console.log(
        `[climate-worker] automations processed=${result.processed}`,
        result.results,
      );
    }
  } catch (error) {
    console.error("[climate-worker] automation failed", error);
    touchWorkerHealth({
      detail: `automation error: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

function heartbeat() {
  if (shuttingDown) return;
  try {
    touchWorkerHealth({});
  } catch (error) {
    console.error("[climate-worker] heartbeat failed", error);
  }
}

function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[climate-worker] shutting down (${signal})`);
  try {
    touchWorkerHealth({ detail: `stopped (${signal})` });
  } catch {
    // ignore
  }
  process.exit(0);
}

async function main() {
  console.log(
    `[climate-worker] history every ${Math.round(HISTORY_MS / 1000)}s · timers/schedules every ${Math.round(TIMER_MS / 1000)}s · automations every ${Math.round(AUTOMATION_MS / 1000)}s · heartbeat every ${Math.round(HEARTBEAT_MS / 1000)}s`,
  );

  // Heartbeat + intervals first so diagnostics stay online even if AC polls hang.
  touchWorkerHealth({ detail: "started" });
  const heartbeatInterval = setInterval(heartbeat, HEARTBEAT_MS);
  const historyInterval = setInterval(() => {
    void historyTick();
  }, HISTORY_MS);
  const timerInterval = setInterval(() => {
    void timerTick();
  }, TIMER_MS);
  const automationInterval = setInterval(() => {
    void automationTick();
  }, AUTOMATION_MS);

  // Keep intervals ref'd so the process stays alive as a long-running service.
  void heartbeatInterval;
  void historyInterval;
  void timerInterval;
  void automationInterval;

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // Kick off first runs without blocking interval registration.
  void historyTick();
  void timerTick();
  void automationTick();
}

void main();
