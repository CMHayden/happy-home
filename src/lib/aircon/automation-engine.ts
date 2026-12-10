import { and, desc, eq, lte } from "drizzle-orm";
import {
  automationOccurrenceKey,
  buildSkipEvaluation,
  computeAdaptiveStart,
  cooldownElapsed,
  estimateCoolingDuration,
  evaluateThresholdArming,
  isWithinDayWindow,
  perthParts,
  weatherIsFresh,
} from "@/lib/aircon/automation-logic";
import {
  getAutomationState,
  getClimateAutomation,
  listClimateAutomations,
  touchAutomationEvaluation,
  upsertAutomationState,
  upsertPendingAutomationExecution,
} from "@/lib/aircon/automation-store";
import type {
  AutomationAction,
  AutomationEvaluation,
  ClimateAutomationRecord,
} from "@/lib/aircon/automation-types";
import {
  comparableCoolingRates,
  detectCoolingSessions,
} from "@/lib/aircon/analytics";
import { getCommandSource } from "@/lib/aircon/command-source";
import { getAirconUnitConfigs } from "@/lib/aircon/config";
import { getClimateReadingsSince } from "@/lib/aircon/history";
import { isUnitOverridden } from "@/lib/aircon/overrides";
import { getClimatePreset } from "@/lib/aircon/preset-store";
import {
  applyRoomSettings,
  friendlyError,
  getAirconStatuses,
  isAirconConfigured,
} from "@/lib/aircon/runtime";
import { getScheduleOwnership } from "@/lib/aircon/schedule-engine";
import { getActiveTimerForUnit } from "@/lib/aircon/timers";
import type { AirconUnitStatus } from "@/lib/aircon/types";
import { db } from "@/lib/db/client";
import { climateAutomationExecutions } from "@/lib/db/schema";

function nowIso() {
  return new Date().toISOString();
}

export type WeatherContext = {
  fetchedAt: string;
  outdoorTempC: number | null;
  tomorrowMaxC: number | null;
  rainProbability: number | null;
};

export type AutomationEngineContext = {
  now: Date;
  units: AirconUnitStatus[];
  weather: WeatherContext | null;
  dryRun?: boolean;
};

function unitMap(units: AirconUnitStatus[]) {
  return new Map(units.map((u) => [u.id, u]));
}

function ratesForUnit(unitId: string, indoor: number, target: number) {
  const start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const readings = getClimateReadingsSince(start, [unitId]);
  const sessions = detectCoolingSessions(readings);
  return comparableCoolingRates(sessions, indoor, target);
}

function alreadyMatches(
  unit: AirconUnitStatus,
  action: AutomationAction,
): boolean {
  if (action.type === "off") return unit.power === false;
  if (action.type === "cool" || action.type === "heat") {
    if (!unit.power) return false;
    if (action.mode && unit.mode !== action.mode) return false;
    if (
      action.targetTemp != null &&
      Math.abs(unit.targetTemp - action.targetTemp) > 0.3
    ) {
      return false;
    }
    if (action.fan && unit.fan !== action.fan) return false;
    return true;
  }
  return false;
}

function actionToRooms(
  unitId: string,
  action: AutomationAction,
  autoOffMinutes?: number | null,
) {
  if (action.type === "off") {
    return [{ unitId, power: false as const }];
  }
  if (action.type === "preset" && action.presetId) {
    const preset = getClimatePreset(action.presetId);
    if (!preset) return [];
    return preset.rooms.filter((r) => r.unitId === unitId);
  }
  if (action.type === "cool" || action.type === "heat") {
    return [
      {
        unitId,
        power: true,
        mode: action.mode ?? (action.type === "heat" ? "heat" : "cool"),
        targetTemp: action.targetTemp,
        fan: action.fan ?? "auto",
        autoOffMinutes: autoOffMinutes ?? null,
      },
    ];
  }
  return [];
}

function blockedByHigherAuthority(unitId: string): string | null {
  if (isUnitOverridden(unitId)) {
    return "Manual override is active";
  }
  if (getScheduleOwnership(unitId)) {
    return "An active schedule owns this unit";
  }
  const source = getCommandSource(unitId);
  if (source?.source === "manual" || source?.source === "preset") {
    const age = Date.now() - Date.parse(source.at);
    // Short grace window so automations do not immediately overwrite a just-issued manual/preset
    if (Number.isFinite(age) && age < 15 * 60 * 1000) {
      return `Recent ${source.source} command takes precedence`;
    }
  }
  return null;
}

function antiShortCycle(
  unit: AirconUnitStatus,
  lastFireAt: string | null | undefined,
  minOnMinutes: number | undefined,
  now: Date,
): string | null {
  const minMs = Math.max(5, minOnMinutes ?? 10) * 60_000;
  if (lastFireAt) {
    const since = now.getTime() - Date.parse(lastFireAt);
    if (Number.isFinite(since) && since < minMs) {
      return `Anti-short-cycle: waited ${Math.round(since / 60_000)}m of ${Math.round(minMs / 60_000)}m minimum`;
    }
  }
  // If unit just reached target, don't re-command
  if (
    unit.power &&
    unit.indoorTemp != null &&
    Math.abs(unit.indoorTemp - unit.targetTemp) <= 0.5
  ) {
    // Allow notify-only paths; write paths check alreadyMatches separately
  }
  return null;
}

export function evaluateAutomationForUnit(
  automation: ClimateAutomationRecord,
  unit: AirconUnitStatus,
  ctx: AutomationEngineContext,
): AutomationEvaluation {
  const { now } = ctx;
  const config = automation.config;

  if (!automation.enabled && !ctx.dryRun) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Automation is disabled",
    ]);
  }

  if (!isWithinDayWindow(config, now)) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Outside configured day/time window",
    ]);
  }

  const state = getAutomationState(automation.id, unit.id);
  if (
    !cooldownElapsed(state?.lastFireAt, config.cooldownMinutes, now) &&
    automation.triggerType !== "adaptive_comfort"
  ) {
    return buildSkipEvaluation(automation.id, unit.id, [
      `Cooldown active (${config.cooldownMinutes ?? 0}m)`,
    ]);
  }

  if (!unit.online || unit.fetchedAt == null) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Device unreachable",
    ]);
  }

  if (Date.now() - unit.fetchedAt > 90_000) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Device status is stale",
    ]);
  }

  switch (automation.triggerType) {
    case "threshold":
      return evaluateThreshold(automation, unit, ctx, state?.armed ?? true);
    case "adaptive_comfort":
      return evaluateAdaptive(automation, unit, ctx);
    case "natural_cooling":
      return evaluateNaturalCooling(automation, unit, ctx);
    case "long_running":
      return evaluateLongRunning(automation, unit, ctx);
    case "weather_suggest":
    case "weather_auto":
      return evaluateWeather(automation, unit, ctx);
    default:
      return buildSkipEvaluation(automation.id, unit.id, [
        "Unknown trigger type",
      ]);
  }
}

function evaluateThreshold(
  automation: ClimateAutomationRecord,
  unit: AirconUnitStatus,
  ctx: AutomationEngineContext,
  armed: boolean,
): AutomationEvaluation {
  const config = automation.config;
  if (unit.indoorTemp == null) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "No indoor temperature reading",
    ]);
  }

  const arming = evaluateThresholdArming({
    comparator: config.comparator ?? "above",
    thresholdC: config.thresholdC ?? 28,
    hysteresisC: config.hysteresisC ?? 1,
    indoorC: unit.indoorTemp,
    armed,
  });

  // Persist arming changes even when not firing (caller handles in execute path)
  if (!arming.shouldFire) {
    const decision: AutomationEvaluation = {
      automationId: automation.id,
      unitId: unit.id,
      decision: "skip",
      reasons: [arming.reason],
    };
    (decision as AutomationEvaluation & { nextArmed?: boolean }).nextArmed =
      arming.nextArmed;
    return decision;
  }

  if (config.action.type === "notify") {
    return {
      automationId: automation.id,
      unitId: unit.id,
      decision: ctx.dryRun ? "would_run" : "notify",
      reasons: [arming.reason],
      action: config.action,
    };
  }

  const block = blockedByHigherAuthority(unit.id);
  if (block) {
    return {
      automationId: automation.id,
      unitId: unit.id,
      decision: "blocked",
      reasons: [arming.reason, block],
      action: config.action,
    };
  }

  const short = antiShortCycle(
    unit,
    getAutomationState(automation.id, unit.id)?.lastFireAt,
    config.minOnMinutes,
    ctx.now,
  );
  if (short) {
    return buildSkipEvaluation(automation.id, unit.id, [arming.reason, short]);
  }

  if (alreadyMatches(unit, config.action)) {
    return buildSkipEvaluation(automation.id, unit.id, [
      arming.reason,
      "Device already matches requested state",
    ]);
  }

  return {
    automationId: automation.id,
    unitId: unit.id,
    decision: ctx.dryRun ? "would_run" : "run",
    reasons: [arming.reason],
    action: config.action,
  };
}

function evaluateAdaptive(
  automation: ClimateAutomationRecord,
  unit: AirconUnitStatus,
  ctx: AutomationEngineContext,
): AutomationEvaluation {
  const config = automation.config;
  const target = config.action.targetTemp ?? 22;
  const state = getAutomationState(automation.id, unit.id);

  if (unit.indoorTemp == null) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "No indoor temperature reading",
    ]);
  }

  const rates = ratesForUnit(unit.id, unit.indoorTemp, target);
  const estimate = estimateCoolingDuration({
    indoorC: unit.indoorTemp,
    targetC: target,
    outdoorC: unit.outdoorTemp,
    ratesCPerHour: rates,
    bufferMinutes: config.bufferMinutes ?? 10,
  });

  const plan = computeAdaptiveStart({
    now: ctx.now,
    readyTime: config.readyTime ?? "22:30",
    earliestStart: config.earliestStart ?? "20:00",
    latestStart: config.latestStart ?? "22:00",
    estimate,
    fallbackStart: config.fallbackStart,
    committedStartAt: state?.committedStartAt,
  });

  if (plan.skipped || !plan.predictedStartAt) {
    return {
      automationId: automation.id,
      unitId: unit.id,
      decision: "skip",
      reasons: [plan.reason],
      plannedStartAt: null,
      estimateMinutes: estimate
        ? { low: estimate.lowMinutes, high: estimate.highMinutes }
        : null,
      confidence: estimate?.confidence ?? null,
    };
  }

  // Update planned start (caller persists)
  const startMs = Date.parse(plan.predictedStartAt);
  const untilStart = startMs - ctx.now.getTime();

  // Already past start — try to run
  if (untilStart <= 60_000) {
    if (!cooldownElapsed(state?.lastFireAt, 12 * 60, ctx.now)) {
      return buildSkipEvaluation(automation.id, unit.id, [
        "Adaptive start already fired for this window",
      ]);
    }

    const block = blockedByHigherAuthority(unit.id);
    if (block) {
      return {
        automationId: automation.id,
        unitId: unit.id,
        decision: "blocked",
        reasons: [plan.reason, block],
        plannedStartAt: plan.predictedStartAt,
        action: config.action,
        estimateMinutes: estimate
          ? { low: estimate.lowMinutes, high: estimate.highMinutes }
          : null,
        confidence: estimate?.confidence ?? null,
      };
    }

    if (alreadyMatches(unit, config.action)) {
      return buildSkipEvaluation(automation.id, unit.id, [
        "Device already operating at requested comfort settings",
      ]);
    }

    // Don't start if indoor already at/below target
    if (unit.indoorTemp <= target + 0.3) {
      return buildSkipEvaluation(automation.id, unit.id, [
        "Room already at desired temperature — thermostat can manage",
      ]);
    }

    return {
      automationId: automation.id,
      unitId: unit.id,
      decision: ctx.dryRun ? "would_run" : "run",
      reasons: [
        plan.reason,
        `Starting adaptive cooling toward ${target}°C by ${config.readyTime}`,
      ],
      action: config.action,
      plannedStartAt: plan.predictedStartAt,
      estimateMinutes: estimate
        ? { low: estimate.lowMinutes, high: estimate.highMinutes }
        : null,
      confidence: estimate?.confidence ?? null,
    };
  }

  return {
    automationId: automation.id,
    unitId: unit.id,
    decision: "skip",
    reasons: [
      plan.reason,
      `Next planned start ${new Date(plan.predictedStartAt).toLocaleTimeString("en-AU", { timeZone: "Australia/Perth", hour: "numeric", minute: "2-digit" })}`,
    ],
    plannedStartAt: plan.predictedStartAt,
    estimateMinutes: estimate
      ? { low: estimate.lowMinutes, high: estimate.highMinutes }
      : null,
    confidence: estimate?.confidence ?? null,
  };
}

function evaluateNaturalCooling(
  automation: ClimateAutomationRecord,
  unit: AirconUnitStatus,
  ctx: AutomationEngineContext,
): AutomationEvaluation {
  const delta = automation.config.outdoorDeltaC ?? 3;
  if (unit.indoorTemp == null || unit.outdoorTemp == null) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Need indoor and outdoor temperatures",
    ]);
  }
  if (unit.outdoorTemp > unit.indoorTemp - delta) {
    return buildSkipEvaluation(automation.id, unit.id, [
      `Outdoor not cool enough (need ≥${delta}°C below indoor)`,
    ]);
  }

  const rain = ctx.weather?.rainProbability;
  const reasons = [
    `Outdoor ${unit.outdoorTemp}°C is cooler than indoor ${unit.indoorTemp}°C`,
  ];
  if (rain != null && rain >= 40) {
    reasons.push(`Rain probability ${rain}% — windows may not be ideal`);
  }
  if (unit.power && unit.mode === "cool") {
    reasons.push("Cooling is currently running");
  }

  return {
    automationId: automation.id,
    unitId: unit.id,
    decision: ctx.dryRun ? "would_run" : "notify",
    reasons,
    action: { type: "notify" },
  };
}

function evaluateLongRunning(
  automation: ClimateAutomationRecord,
  unit: AirconUnitStatus,
  ctx: AutomationEngineContext,
): AutomationEvaluation {
  if (!unit.power) {
    return buildSkipEvaluation(automation.id, unit.id, ["Unit is off"]);
  }

  const hours = automation.config.poweredOnHours ?? 4;
  const start = new Date(
    ctx.now.getTime() - (hours + 1) * 60 * 60 * 1000,
  ).toISOString();
  const readings = getClimateReadingsSince(start, [unit.id]);
  let poweredMs = 0;
  let demandMs = 0;
  for (let i = 0; i < readings.length; i++) {
    const r = readings[i];
    const next = readings[i + 1];
    const interval = next
      ? Math.min(
          20 * 60 * 1000,
          Math.max(0, Date.parse(next.recordedAt) - Date.parse(r.recordedAt)),
        )
      : 5 * 60 * 1000;
    if (r.power) poweredMs += interval;
    if (r.compressorDemand === true) demandMs += interval;
  }

  if (poweredMs < hours * 60 * 60 * 1000) {
    return buildSkipEvaluation(automation.id, unit.id, [
      `Powered-on about ${Math.round(poweredMs / 60_000)}m (threshold ${hours}h)`,
    ]);
  }

  return {
    automationId: automation.id,
    unitId: unit.id,
    decision: ctx.dryRun ? "would_run" : "notify",
    reasons: [
      `Unit powered on ~${Math.round(poweredMs / 3_600_000)}h`,
      demandMs > 0
        ? `Observed compressor demand ~${Math.round(demandMs / 60_000)}m (demand flag, not metered energy)`
        : "Compressor demand history not yet available for this window",
    ],
    action: { type: "notify" },
  };
}

function evaluateWeather(
  automation: ClimateAutomationRecord,
  unit: AirconUnitStatus,
  ctx: AutomationEngineContext,
): AutomationEvaluation {
  const weather = ctx.weather;
  if (!weather || !weatherIsFresh(weather.fetchedAt, ctx.now)) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Weather data unavailable or stale",
    ]);
  }
  if (weather.tomorrowMaxC == null) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Tomorrow's forecast maximum unavailable",
    ]);
  }
  const threshold = automation.config.forecastMaxC ?? 35;
  if (weather.tomorrowMaxC < threshold) {
    return buildSkipEvaluation(automation.id, unit.id, [
      `Tomorrow max ${weather.tomorrowMaxC}°C below threshold ${threshold}°C`,
    ]);
  }

  if (automation.triggerType === "weather_suggest") {
    return {
      automationId: automation.id,
      unitId: unit.id,
      decision: ctx.dryRun ? "would_run" : "notify",
      reasons: [
        `Tomorrow forecast ${weather.tomorrowMaxC}°C exceeds ${threshold}°C`,
        "Suggest pre-cooling — automatic mode requires a separate weather_auto rule",
      ],
      action: automation.config.action,
    };
  }

  // weather_auto — only runs write when explicitly this trigger type (opt-in rule)
  const block = blockedByHigherAuthority(unit.id);
  if (block) {
    return {
      automationId: automation.id,
      unitId: unit.id,
      decision: "blocked",
      reasons: [
        `Tomorrow forecast ${weather.tomorrowMaxC}°C exceeds ${threshold}°C`,
        block,
      ],
      action: automation.config.action,
    };
  }

  if (alreadyMatches(unit, automation.config.action)) {
    return buildSkipEvaluation(automation.id, unit.id, [
      "Device already matches pre-cool settings",
    ]);
  }

  return {
    automationId: automation.id,
    unitId: unit.id,
    decision: ctx.dryRun ? "would_run" : "run",
    reasons: [
      `Tomorrow forecast ${weather.tomorrowMaxC}°C exceeds ${threshold}°C`,
      "Pre-cooling may shift electricity use rather than reduce it",
    ],
    action: automation.config.action,
  };
}

export type DryRunResult = {
  automation: ClimateAutomationRecord;
  evaluations: AutomationEvaluation[];
  wouldOperateEquipment: boolean;
};

/** Evaluate without claiming or writing devices. */
export function dryRunAutomation(
  automationId: number,
  ctx: Omit<AutomationEngineContext, "dryRun">,
): DryRunResult {
  const automation = getClimateAutomation(automationId);
  if (!automation) throw new Error("Automation not found.");
  const units = unitMap(ctx.units);
  const evaluations: AutomationEvaluation[] = [];

  for (const unitId of automation.config.unitIds) {
    const unit = units.get(unitId);
    if (!unit) {
      evaluations.push(
        buildSkipEvaluation(automationId, unitId, ["Unit not in status list"]),
      );
      continue;
    }
    evaluations.push(
      evaluateAutomationForUnit(automation, unit, { ...ctx, dryRun: true }),
    );
  }

  return {
    automation,
    evaluations,
    wouldOperateEquipment: evaluations.some((e) => e.decision === "would_run"),
  };
}

async function executeEvaluation(
  automation: ClimateAutomationRecord,
  evaluation: AutomationEvaluation,
  unit: AirconUnitStatus,
): Promise<{ ok: boolean; message: string }> {
  const now = new Date();
  const occurrenceKey = automationOccurrenceKey(
    automation.id,
    unit.id,
    now,
    automation.triggerType === "adaptive_comfort" ? 15 : 5,
  );

  upsertPendingAutomationExecution({
    automationId: automation.id,
    occurrenceKey,
    intendedAt: now.toISOString(),
    decision: evaluation.decision,
  });

  const claimed = claimAutomationExecution(occurrenceKey);
  if (!claimed) {
    return { ok: true, message: "Already claimed by another worker" };
  }

  if (automation.triggerType === "threshold") {
    const indoor = unit.indoorTemp;
    if (indoor != null) {
      const arming = evaluateThresholdArming({
        comparator: automation.config.comparator ?? "above",
        thresholdC: automation.config.thresholdC ?? 28,
        hysteresisC: automation.config.hysteresisC ?? 1,
        indoorC: indoor,
        armed: getAutomationState(automation.id, unit.id)?.armed ?? true,
      });
      upsertAutomationState(automation.id, unit.id, {
        armed: arming.nextArmed,
      });
    }
  }

  if (
    evaluation.decision === "skip" ||
    evaluation.decision === "blocked"
  ) {
    const reasons = evaluation.reasons ?? [];
    completeExecution(claimed.id, {
      status: "skipped",
      decision: evaluation.decision,
      skipReason: reasons.join(". "),
    });
    touchAutomationEvaluation(
      automation.id,
      reasons[0] ?? "Skipped",
      false,
    );
    return { ok: true, message: reasons.join(". ") };
  }

  if (evaluation.decision === "notify") {
    completeExecution(claimed.id, {
      status: "completed",
      decision: "notify",
      resultsJson: JSON.stringify({
        notify: true,
        reasons: evaluation.reasons,
      }),
    });
    upsertAutomationState(automation.id, unit.id, {
      lastFireAt: nowIso(),
      armed: false,
    });
    touchAutomationEvaluation(
      automation.id,
      evaluation.reasons[0] ?? "Notified",
      true,
    );
    return { ok: true, message: evaluation.reasons.join(". ") };
  }

  // Final safety before write
  const block = blockedByHigherAuthority(unit.id);
  if (block) {
    completeExecution(claimed.id, {
      status: "skipped",
      decision: "blocked",
      skipReason: block,
    });
    touchAutomationEvaluation(automation.id, block, false);
    return { ok: true, message: block };
  }

  const action = evaluation.action ?? automation.config.action;
  if (action.type === "notify" || action.type === "suggest_preset") {
    completeExecution(claimed.id, {
      status: "completed",
      decision: "notify",
      resultsJson: JSON.stringify({ reasons: evaluation.reasons }),
    });
    upsertAutomationState(automation.id, unit.id, { lastFireAt: nowIso() });
    touchAutomationEvaluation(
      automation.id,
      evaluation.reasons[0] ?? "Suggestion recorded",
      true,
    );
    return { ok: true, message: evaluation.reasons.join(". ") };
  }

  if (alreadyMatches(unit, action)) {
    completeExecution(claimed.id, {
      status: "skipped",
      decision: "skip",
      skipReason: "Device already matches",
    });
    return { ok: true, message: "Device already matches" };
  }

  // Timer conflict: don't cancel timers on start; cancel on off
  if (action.type === "off") {
    const timer = getActiveTimerForUnit(unit.id);
    if (timer) {
      // Leave timer; off will reconcile
    }
  }

  const rooms = actionToRooms(
    unit.id,
    action,
    automation.config.autoOffMinutes,
  );
  if (rooms.length === 0) {
    completeExecution(claimed.id, {
      status: "failed",
      decision: "run",
      lastError: "No executable rooms for action",
    });
    return { ok: false, message: "No executable rooms" };
  }

  try {
    const applied = await applyRoomSettings(rooms, {
      source: "automation",
      detail: automation.name,
      setOverride: false,
      autoOffMinutes: automation.config.autoOffMinutes,
    });
    const failed = applied.results.filter((r) => !r.ok);
    completeExecution(claimed.id, {
      status: failed.length === 0 ? "completed" : "failed",
      decision: "run",
      resultsJson: JSON.stringify(applied.results),
      lastError:
        failed.length > 0
          ? failed.map((r) => `${r.name}: ${r.error}`).join(" · ")
          : null,
    });
    upsertAutomationState(automation.id, unit.id, {
      lastFireAt: nowIso(),
      armed: false,
      committedStartAt:
        automation.triggerType === "adaptive_comfort"
          ? evaluation.plannedStartAt ?? nowIso()
          : undefined,
    });
    touchAutomationEvaluation(
      automation.id,
      failed.length === 0
        ? evaluation.reasons[0] ?? "Executed"
        : `Partial failure: ${failed.map((r) => r.error).join(", ")}`,
      true,
    );
    return {
      ok: failed.length === 0,
      message: evaluation.reasons.join(". "),
    };
  } catch (error) {
    const message = friendlyError(error);
    completeExecution(claimed.id, {
      status: claimed.attemptCount >= 3 ? "failed" : "pending",
      decision: "run",
      lastError: message,
    });
    touchAutomationEvaluation(automation.id, message, false);
    return { ok: false, message };
  }
}

function claimAutomationExecution(occurrenceKey: string) {
  const now = nowIso();
  const staleClaimCutoff = new Date(Date.now() - 2 * 60_000).toISOString();

  db.update(climateAutomationExecutions)
    .set({ status: "pending", claimedAt: null })
    .where(
      and(
        eq(climateAutomationExecutions.status, "claimed"),
        lte(climateAutomationExecutions.claimedAt, staleClaimCutoff),
      ),
    )
    .run();

  const row = db
    .select()
    .from(climateAutomationExecutions)
    .where(
      and(
        eq(climateAutomationExecutions.occurrenceKey, occurrenceKey),
        eq(climateAutomationExecutions.status, "pending"),
      ),
    )
    .all()[0];
  if (!row) return null;

  const result = db
    .update(climateAutomationExecutions)
    .set({
      status: "claimed",
      claimedAt: now,
      attemptCount: row.attemptCount + 1,
    })
    .where(
      and(
        eq(climateAutomationExecutions.id, row.id),
        eq(climateAutomationExecutions.status, "pending"),
      ),
    )
    .run();

  if (result.changes !== 1) return null;
  return { ...row, attemptCount: row.attemptCount + 1 };
}

function completeExecution(
  id: number,
  patch: {
    status: "completed" | "failed" | "skipped" | "pending";
    decision?: string;
    resultsJson?: string;
    lastError?: string | null;
    skipReason?: string;
  },
) {
  db.update(climateAutomationExecutions)
    .set({
      status: patch.status,
      completedAt: patch.status === "pending" ? null : nowIso(),
      decision: patch.decision ?? null,
      resultsJson: patch.resultsJson ?? null,
      lastError: patch.lastError ?? null,
      skipReason: patch.skipReason ?? null,
      claimedAt: patch.status === "pending" ? null : null,
    })
    .where(eq(climateAutomationExecutions.id, id))
    .run();
}

async function fetchWeatherContext(): Promise<WeatherContext | null> {
  try {
    const { getWeekForecast, getWeatherForBullCreek } = await import(
      "@/lib/weather"
    );
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Australia/Perth",
    });
    const tomorrowDate = new Date(
      Date.parse(`${today}T12:00:00+08:00`) + 24 * 60 * 60 * 1000,
    );
    const tomorrow = tomorrowDate.toLocaleDateString("en-CA", {
      timeZone: "Australia/Perth",
    });
    const [current, forecast] = await Promise.all([
      getWeatherForBullCreek(),
      getWeekForecast(today, tomorrow),
    ]);
    const tomorrowRow = forecast.find((d) => d.date === tomorrow);
    if (current.label === "Unavailable" && !tomorrowRow) return null;
    return {
      fetchedAt: nowIso(),
      outdoorTempC: current.temperature || null,
      tomorrowMaxC: tomorrowRow?.temperature ?? null,
      rainProbability:
        current.precipitationProbability ??
        tomorrowRow?.precipitationProbability ??
        null,
    };
  } catch {
    return null;
  }
}

/** Persist adaptive planned starts without executing. */
function updateAdaptivePlans(
  automation: ClimateAutomationRecord,
  units: AirconUnitStatus[],
  now: Date,
) {
  if (automation.triggerType !== "adaptive_comfort") return;
  const map = unitMap(units);
  for (const unitId of automation.config.unitIds) {
    const unit = map.get(unitId);
    if (!unit || unit.indoorTemp == null) continue;
    const target = automation.config.action.targetTemp ?? 22;
    const rates = ratesForUnit(unitId, unit.indoorTemp, target);
    const estimate = estimateCoolingDuration({
      indoorC: unit.indoorTemp,
      targetC: target,
      outdoorC: unit.outdoorTemp,
      ratesCPerHour: rates,
      bufferMinutes: automation.config.bufferMinutes ?? 10,
    });
    const state = getAutomationState(automation.id, unitId);
    const plan = computeAdaptiveStart({
      now,
      readyTime: automation.config.readyTime ?? "22:30",
      earliestStart: automation.config.earliestStart ?? "20:00",
      latestStart: automation.config.latestStart ?? "22:00",
      estimate,
      fallbackStart: automation.config.fallbackStart,
      committedStartAt: state?.committedStartAt,
    });
    if (plan.predictedStartAt) {
      const commit =
        state?.committedStartAt ??
        (Date.parse(plan.predictedStartAt) - now.getTime() < 45 * 60_000
          ? plan.predictedStartAt
          : null);
      upsertAutomationState(automation.id, unitId, {
        plannedStartAt: plan.predictedStartAt,
        committedStartAt: commit,
        metaJson: JSON.stringify({
          estimate,
          reason: plan.reason,
          useFallback: plan.useFallback,
        }),
      });
    }
  }
}

export async function processAutomations() {
  if (!isAirconConfigured()) {
    return { processed: 0, results: [] as { id: number; message: string }[] };
  }

  const now = new Date();
  const units = await getAirconStatuses({ bypassCache: true });
  const weather = await fetchWeatherContext();
  const automations = listClimateAutomations().filter((a) => a.enabled);
  // Deterministic: higher priority number runs later (lower priority value first)
  automations.sort((a, b) => a.priority - b.priority || a.id - b.id);

  const results: { id: number; message: string }[] = [];
  const unitBusy = new Set<string>();

  for (const automation of automations) {
    updateAdaptivePlans(automation, units, now);
    const map = unitMap(units);

    for (const unitId of automation.config.unitIds) {
      const unit = map.get(unitId);
      if (!unit) continue;

      // Threshold arming updates even when not firing
      if (automation.triggerType === "threshold" && unit.indoorTemp != null) {
        const state = getAutomationState(automation.id, unitId);
        const arming = evaluateThresholdArming({
          comparator: automation.config.comparator ?? "above",
          thresholdC: automation.config.thresholdC ?? 28,
          hysteresisC: automation.config.hysteresisC ?? 1,
          indoorC: unit.indoorTemp,
          armed: state?.armed ?? true,
        });
        if (arming.nextArmed !== (state?.armed ?? true) && !arming.shouldFire) {
          upsertAutomationState(automation.id, unitId, {
            armed: arming.nextArmed,
          });
        }
      }

      const evaluation = evaluateAutomationForUnit(automation, unit, {
        now,
        units,
        weather,
      });

      if (
        evaluation.decision === "run" ||
        evaluation.decision === "notify"
      ) {
        if (unitBusy.has(unitId) && evaluation.decision === "run") {
          results.push({
            id: automation.id,
            message: `Skipped ${unitId}: lower-priority conflict`,
          });
          continue;
        }
        const result = await executeEvaluation(automation, evaluation, unit);
        if (evaluation.decision === "run") unitBusy.add(unitId);
        results.push({ id: automation.id, message: result.message });
      } else {
        touchAutomationEvaluation(
          automation.id,
          evaluation.reasons[0] ?? "Evaluated",
          false,
        );
      }
    }
  }

  return { processed: results.length, results, perth: perthParts(now) };
}

/** Home widget one-liner from adaptive / threshold state. */
export function getAutomationHomeLabel(): string | null {
  const enabled = listClimateAutomations().filter((a) => a.enabled);
  for (const automation of enabled) {
    if (automation.triggerType === "adaptive_comfort") {
      for (const unitId of automation.config.unitIds) {
        const state = getAutomationState(automation.id, unitId);
        const name =
          getAirconUnitConfigs().find((u) => u.id === unitId)?.name ?? "Room";
        if (state?.committedStartAt || state?.plannedStartAt) {
          const at = state.committedStartAt ?? state.plannedStartAt!;
          const label = new Date(at).toLocaleTimeString("en-AU", {
            timeZone: "Australia/Perth",
            hour: "numeric",
            minute: "2-digit",
          });
          return `Adaptive cooling starts at ${label}.`;
        }
        if (automation.config.readyTime) {
          return `${name} ready by ${automation.config.readyTime}.`;
        }
      }
    }
  }

  const failed = db
    .select()
    .from(climateAutomationExecutions)
    .where(eq(climateAutomationExecutions.status, "failed"))
    .orderBy(desc(climateAutomationExecutions.intendedAt))
    .limit(1)
    .all()[0];
  if (failed && Date.now() - Date.parse(failed.intendedAt) < 6 * 60 * 60 * 1000) {
    return "Automation paused.";
  }

  for (const automation of enabled) {
    if (
      automation.triggerType === "threshold" &&
      automation.lastResult?.toLowerCase().includes("exceed")
    ) {
      return "Hot room alert.";
    }
  }

  return null;
}
