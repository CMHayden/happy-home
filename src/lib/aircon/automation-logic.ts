import type {
  AutomationAction,
  AutomationConfig,
  AutomationEvaluation,
  AutomationTriggerType,
} from "@/lib/aircon/automation-types";

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseHmToMinutes(hm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h > 23 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

/** Perth-local wall-clock parts from a Date (UTC instant). */
export function perthParts(now: Date): {
  day: number;
  minutes: number;
  dateKey: string;
  isoDate: string;
} {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Perth",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(now).map((p) => [p.type, p.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const day = weekdayMap[parts.weekday ?? ""] ?? now.getUTCDay();
  const minutes =
    Number(parts.hour ?? 0) * 60 + Number(parts.minute ?? 0);
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  return { day, minutes, dateKey, isoDate: dateKey };
}

/** Build UTC ISO for a Perth local date + HH:mm. */
export function perthLocalToUtcIso(dateKey: string, hm: string): string | null {
  const mins = parseHmToMinutes(hm);
  if (mins == null) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  // Australia/Perth is fixed UTC+8
  const utc = Date.UTC(
    Number(dateKey.slice(0, 4)),
    Number(dateKey.slice(5, 7)) - 1,
    Number(dateKey.slice(8, 10)),
    h - 8,
    m,
    0,
    0,
  );
  if (!Number.isFinite(utc)) return null;
  return new Date(utc).toISOString();
}

export function isWithinDayWindow(
  config: Pick<AutomationConfig, "days" | "timeStart" | "timeEnd">,
  now: Date,
): boolean {
  const { day, minutes } = perthParts(now);
  if (config.days && config.days.length > 0 && !config.days.includes(day)) {
    return false;
  }
  const start = config.timeStart ? parseHmToMinutes(config.timeStart) : null;
  const end = config.timeEnd ? parseHmToMinutes(config.timeEnd) : null;
  if (start == null && end == null) return true;
  if (start != null && end != null) {
    if (start <= end) return minutes >= start && minutes < end;
    // overnight window
    return minutes >= start || minutes < end;
  }
  if (start != null) return minutes >= start;
  if (end != null) return minutes < end;
  return true;
}

export function cooldownElapsed(
  lastFireAt: string | null | undefined,
  cooldownMinutes: number | undefined,
  now: Date,
): boolean {
  if (!cooldownMinutes || cooldownMinutes <= 0) return true;
  if (!lastFireAt) return true;
  const last = Date.parse(lastFireAt);
  if (!Number.isFinite(last)) return true;
  return now.getTime() - last >= cooldownMinutes * 60_000;
}

/**
 * Edge-triggered threshold with hysteresis.
 * armed=true means ready to fire on next crossing.
 * After fire: disarm until temp recovers past hysteresis band.
 */
export function evaluateThresholdArming(input: {
  comparator: "above" | "below";
  thresholdC: number;
  hysteresisC: number;
  indoorC: number;
  armed: boolean;
}): { shouldFire: boolean; nextArmed: boolean; reason: string } {
  const hyst = Math.max(0.1, input.hysteresisC);
  if (input.comparator === "above") {
    const rearmBelow = input.thresholdC - hyst;
    if (input.armed) {
      if (input.indoorC > input.thresholdC) {
        return {
          shouldFire: true,
          nextArmed: false,
          reason: `Indoor ${input.indoorC.toFixed(1)}°C exceeds ${input.thresholdC}°C`,
        };
      }
      return {
        shouldFire: false,
        nextArmed: true,
        reason: `Waiting for indoor above ${input.thresholdC}°C (now ${input.indoorC.toFixed(1)}°C)`,
      };
    }
    // disarmed — wait until below rearm
    if (input.indoorC < rearmBelow) {
      return {
        shouldFire: false,
        nextArmed: true,
        reason: `Re-armed: indoor fell below ${rearmBelow.toFixed(1)}°C`,
      };
    }
    return {
      shouldFire: false,
      nextArmed: false,
      reason: `Disarmed until indoor below ${rearmBelow.toFixed(1)}°C (now ${input.indoorC.toFixed(1)}°C)`,
    };
  }

  // below
  const rearmAbove = input.thresholdC + hyst;
  if (input.armed) {
    if (input.indoorC < input.thresholdC) {
      return {
        shouldFire: true,
        nextArmed: false,
        reason: `Indoor ${input.indoorC.toFixed(1)}°C is below ${input.thresholdC}°C`,
      };
    }
    return {
      shouldFire: false,
      nextArmed: true,
      reason: `Waiting for indoor below ${input.thresholdC}°C (now ${input.indoorC.toFixed(1)}°C)`,
    };
  }
  if (input.indoorC > rearmAbove) {
    return {
      shouldFire: false,
      nextArmed: true,
      reason: `Re-armed: indoor rose above ${rearmAbove.toFixed(1)}°C`,
    };
  }
  return {
    shouldFire: false,
    nextArmed: false,
    reason: `Disarmed until indoor above ${rearmAbove.toFixed(1)}°C (now ${input.indoorC.toFixed(1)}°C)`,
  };
}

export type CoolingEstimateInput = {
  indoorC: number;
  targetC: number;
  outdoorC?: number | null;
  /** Historical comparable session cooling rates °C/hour */
  ratesCPerHour: number[];
  bufferMinutes?: number;
};

export type CoolingEstimate = {
  lowMinutes: number;
  highMinutes: number;
  midMinutes: number;
  confidence: "low" | "medium" | "high";
  comparableSessions: number;
};

/**
 * Estimate cooling duration from historical rates.
 * Returns null when insufficient reliable data — never invents a duration.
 */
export function estimateCoolingDuration(
  input: CoolingEstimateInput,
): CoolingEstimate | null {
  if (input.indoorC <= input.targetC + 0.3) {
    return {
      lowMinutes: 0,
      highMinutes: 0,
      midMinutes: 0,
      confidence: "high",
      comparableSessions: input.ratesCPerHour.length,
    };
  }
  const rates = input.ratesCPerHour.filter((r) => r > 0.2);
  if (rates.length < 2) return null;

  const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
  const needed = input.indoorC - input.targetC;
  const outdoor = input.outdoorC;
  const outdoorFactor =
    outdoor != null && outdoor > 30
      ? 1.15
      : outdoor != null && outdoor < 22
        ? 0.9
        : 1;
  const minutes = (needed / avgRate) * outdoorFactor * 60;
  const buffer = Math.min(20, Math.max(0, input.bufferMinutes ?? 0));
  const low = Math.max(5, Math.round(minutes * 0.8));
  const high = Math.max(low + 5, Math.round(minutes * 1.25) + buffer);
  const mid = Math.round((low + high) / 2);
  const confidence: CoolingEstimate["confidence"] =
    rates.length >= 6 ? "high" : rates.length >= 3 ? "medium" : "low";
  return {
    lowMinutes: low,
    highMinutes: high,
    midMinutes: mid,
    confidence,
    comparableSessions: rates.length,
  };
}

export function computeAdaptiveStart(input: {
  now: Date;
  readyTime: string;
  earliestStart: string;
  latestStart: string;
  estimate: CoolingEstimate | null;
  fallbackStart: string | null | undefined;
  committedStartAt: string | null | undefined;
  /** Stable planning: don't move committed start once within this window (minutes). */
  commitLockMinutes?: number;
}): {
  predictedStartAt: string | null;
  useFallback: boolean;
  reason: string;
  skipped: boolean;
} {
  const { dateKey, minutes: nowMins } = perthParts(input.now);
  const readyMins = parseHmToMinutes(input.readyTime);
  const earliest = parseHmToMinutes(input.earliestStart);
  const latest = parseHmToMinutes(input.latestStart);
  if (readyMins == null || earliest == null || latest == null) {
    return {
      predictedStartAt: null,
      useFallback: false,
      reason: "Invalid ready/earliest/latest time configuration",
      skipped: true,
    };
  }

  // If already past ready time today, plan for tomorrow's dateKey conceptually
  // — worker will evaluate daily; here we plan for the next occurrence today if before ready.
  if (nowMins > readyMins + 30) {
    return {
      predictedStartAt: null,
      useFallback: false,
      reason: "Past ready time for today",
      skipped: true,
    };
  }

  let predictedMins: number | null = null;
  let useFallback = false;
  let reason = "";

  if (input.estimate && input.estimate.midMinutes > 0) {
    predictedMins = readyMins - input.estimate.midMinutes;
    reason = `Estimated ${input.estimate.midMinutes} minutes of cooling (${input.estimate.confidence} confidence from ${input.estimate.comparableSessions} sessions)`;
  } else if (input.fallbackStart) {
    predictedMins = parseHmToMinutes(input.fallbackStart);
    useFallback = true;
    reason =
      "Insufficient cooling history — using configured fallback start time";
  } else {
    return {
      predictedStartAt: null,
      useFallback: false,
      reason:
        "Prediction unavailable: not enough comparable cooling sessions and no fallback start configured",
      skipped: true,
    };
  }

  if (predictedMins == null) {
    return {
      predictedStartAt: null,
      useFallback,
      reason: "Could not resolve start time",
      skipped: true,
    };
  }

  // Clamp to earliest/latest
  const clamped = Math.min(latest, Math.max(earliest, predictedMins));
  if (clamped !== predictedMins) {
    reason += `. Clamped to allowed window ${input.earliestStart}–${input.latestStart}`;
  }

  const predictedStartAt = perthLocalToUtcIso(dateKey, minutesToHm(clamped));
  const lockMins = input.commitLockMinutes ?? 20;

  if (input.committedStartAt) {
    const committed = Date.parse(input.committedStartAt);
    if (Number.isFinite(committed)) {
      const delta = Math.abs(committed - (predictedStartAt ? Date.parse(predictedStartAt) : committed));
      // Once committed and within lock window of now, keep committed time
      const untilCommit = committed - input.now.getTime();
      if (untilCommit > 0 && untilCommit < lockMins * 60_000) {
        return {
          predictedStartAt: input.committedStartAt,
          useFallback,
          reason: `${reason}. Keeping committed start (stable planning window)`,
          skipped: false,
        };
      }
      // Don't constantly move: if new prediction within 5 min of committed, keep it
      if (delta < 5 * 60_000) {
        return {
          predictedStartAt: input.committedStartAt,
          useFallback,
          reason: `${reason}. Start already committed`,
          skipped: false,
        };
      }
    }
  }

  return {
    predictedStartAt,
    useFallback,
    reason,
    skipped: false,
  };
}

export function minutesToHm(total: number): string {
  const t = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatAutomationSummary(input: {
  triggerType: AutomationTriggerType;
  config: AutomationConfig;
  roomNames?: Record<string, string>;
}): string {
  const { config, triggerType } = input;
  const rooms =
    config.unitIds
      ?.map((id) => input.roomNames?.[id] ?? id)
      .join(", ") || "selected rooms";
  const dayPart =
    config.days && config.days.length > 0 && config.days.length < 7
      ? describeDays(config.days)
      : "every day";
  const timePart =
    config.timeStart && config.timeEnd
      ? ` between ${config.timeStart} and ${config.timeEnd}`
      : "";
  const cooldown =
    config.cooldownMinutes && config.cooldownMinutes > 0
      ? ` Do not run more than once every ${config.cooldownMinutes} minutes.`
      : "";
  const action = describeAction(config.action);

  switch (triggerType) {
    case "threshold": {
      const cmp = config.comparator === "below" ? "falls below" : "exceeds";
      return `On ${dayPart}${timePart}, if ${rooms} ${cmp} ${config.thresholdC}°C, ${action}.${cooldown}`;
    }
    case "adaptive_comfort":
      return `Reach ${config.action.targetTemp}°C in ${rooms} by ${config.readyTime} on ${dayPart}. Start between ${config.earliestStart} and ${config.latestStart}.${cooldown}`;
    case "weather_suggest":
      return `When tomorrow's forecast exceeds ${config.forecastMaxC}°C, suggest pre-cooling ${rooms}.${cooldown}`;
    case "weather_auto":
      return `When tomorrow's forecast exceeds ${config.forecastMaxC}°C, automatically ${action} for ${rooms} in the approved window.${cooldown}`;
    case "natural_cooling":
      return `When outdoor is at least ${config.outdoorDeltaC ?? 3}°C cooler than ${rooms}, notify about natural cooling.${cooldown}`;
    case "long_running":
      return `Notify when ${rooms} has been powered on for ${config.poweredOnHours ?? 4} hours.${cooldown}`;
    default:
      return `${action} for ${rooms}.${cooldown}`;
  }
}

function describeDays(days: number[]): string {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekdays = [1, 2, 3, 4, 5];
  if (
    days.length === 5 &&
    weekdays.every((d) => days.includes(d))
  ) {
    return "weekdays";
  }
  if (days.length === 2 && days.includes(0) && days.includes(6)) {
    return "weekends";
  }
  return days.map((d) => names[d] ?? String(d)).join(", ");
}

function describeAction(action: AutomationAction): string {
  switch (action.type) {
    case "cool":
      return `cool it to ${action.targetTemp ?? "?"}°C using ${action.fan ?? "auto"} fan`;
    case "heat":
      return `heat it to ${action.targetTemp ?? "?"}°C using ${action.fan ?? "auto"} fan`;
    case "off":
      return "switch cooling off";
    case "preset":
      return `apply preset ${action.presetId ?? ""}`.trim();
    case "suggest_preset":
      return `suggest applying a cooling preset`;
    case "notify":
      return "send a Happy House notification";
    default:
      return "run the configured action";
  }
}

export function readingIsFresh(
  recordedAt: string | null | undefined,
  now: Date,
  maxAgeMs = 15 * 60 * 1000,
): boolean {
  if (!recordedAt) return false;
  const t = Date.parse(recordedAt);
  if (!Number.isFinite(t)) return false;
  return now.getTime() - t <= maxAgeMs;
}

export function weatherIsFresh(
  fetchedAt: string | null | undefined,
  now: Date,
  maxAgeMs = 3 * 60 * 60 * 1000,
): boolean {
  return readingIsFresh(fetchedAt, now, maxAgeMs);
}

export function buildSkipEvaluation(
  automationId: number,
  unitId: string | null,
  reasons: string[],
  decision: AutomationEvaluation["decision"] = "skip",
): AutomationEvaluation {
  return { automationId, unitId, decision, reasons };
}

/** Occurrence key for atomic claims (UTC day + automation + unit + trigger bucket). */
export function automationOccurrenceKey(
  automationId: number,
  unitId: string,
  intendedAt: Date,
  bucketMinutes = 5,
): string {
  const bucket =
    Math.floor(intendedAt.getTime() / (bucketMinutes * 60_000)) *
    bucketMinutes *
    60_000;
  return `auto:${automationId}:${unitId}:${bucket}`;
}

export function nextDayMs(from: Date = new Date()): number {
  return from.getTime() + DAY_MS;
}
