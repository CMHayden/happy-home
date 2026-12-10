import type { HistoryInsight } from "@/lib/aircon/analytics";
import { isClimateStale } from "@/lib/aircon/theme";
import type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
import { formatRemaining, remainingMs } from "@/lib/aircon/timer-types";
import type { AirconUnitStatus } from "@/lib/aircon/types";

export type ClimateSuggestion = {
  id: string;
  icon: string;
  headline: string;
  lines: string[];
  tone: "energy" | "comfort" | "weather" | "info" | "warning" | "danger";
  toneBg: string;
};

export function buildClimateSuggestions(
  units: AirconUnitStatus[],
  options?: {
    hour?: number;
    timers?: ClimateTimerRecord[];
    historyInsights?: HistoryInsight[];
    upcomingSchedule?: {
      name: string;
      intendedAt: string;
      actionKind: string;
    } | null;
    scheduleConflicts?: number;
    recentScheduleFailures?: number;
    automationHints?: {
      id: string;
      headline: string;
      line: string;
      tone: ClimateSuggestion["tone"];
    }[];
    recentAutomationFailures?: number;
  },
): ClimateSuggestion[] {
  const hour =
    options?.hour ??
    Number(
      new Intl.DateTimeFormat("en-AU", {
        timeZone: "Australia/Perth",
        hour: "numeric",
        hour12: false,
      }).format(new Date()),
    );

  const suggestions: ClimateSuggestion[] = [];
  const timers = options?.timers ?? [];

  if ((options?.recentScheduleFailures ?? 0) > 0) {
    suggestions.push({
      id: "schedule-failed",
      icon: "📅",
      headline: "A climate schedule failed",
      lines: ["Check the Schedules tab for details."],
      tone: "danger",
      toneBg: "bg-danger-light",
    });
  }

  if ((options?.recentAutomationFailures ?? 0) > 0) {
    suggestions.push({
      id: "automation-failed",
      icon: "⚙️",
      headline: "An automation failed",
      lines: ["Check the Auto tab for the decision log."],
      tone: "danger",
      toneBg: "bg-danger-light",
    });
  }

  for (const hint of options?.automationHints ?? []) {
    suggestions.push({
      id: hint.id,
      icon: "✨",
      headline: hint.headline,
      lines: [hint.line],
      tone: hint.tone,
      toneBg:
        hint.tone === "weather"
          ? "bg-sky-light"
          : hint.tone === "comfort"
            ? "bg-lavender-light"
            : "bg-yellow-light",
    });
  }

  if ((options?.scheduleConflicts ?? 0) > 0) {
    suggestions.push({
      id: "schedule-overlap",
      icon: "⚠️",
      headline: "Schedules may overlap",
      lines: [`${options?.scheduleConflicts} overlap warning(s) detected.`],
      tone: "warning",
      toneBg: "bg-yellow-light",
    });
  }

  if (options?.upcomingSchedule) {
    const ms = Date.parse(options.upcomingSchedule.intendedAt) - Date.now();
    if (ms > 0 && ms <= 45 * 60 * 1000) {
      const mins = Math.max(1, Math.round(ms / 60_000));
      suggestions.push({
        id: "schedule-soon",
        icon: "📅",
        headline: `${options.upcomingSchedule.name} in ${mins}m`,
        lines: [
          options.upcomingSchedule.actionKind === "end"
            ? "Scheduled turn-off is approaching."
            : "Scheduled climate action is approaching.",
        ],
        tone: "info",
        toneBg: "bg-lavender-light",
      });
    }
  }

  for (const timer of timers) {
    if (timer.status === "failed" && timer.lastError) {
      const unit = units.find((row) => row.id === timer.unitId);
      suggestions.push({
        id: `timer-fail-${timer.id}`,
        icon: "⏱️",
        headline: `${unit?.name ?? "Room"} timer failed`,
        lines: [timer.lastError],
        tone: "danger",
        toneBg: "bg-danger-light",
      });
      continue;
    }

    const ms = remainingMs(timer.expiresAt);
    if (ms > 0 && ms <= 20 * 60 * 1000) {
      const unit = units.find((row) => row.id === timer.unitId);
      suggestions.push({
        id: `timer-soon-${timer.id}`,
        icon: "⏱️",
        headline: `${unit?.name ?? "Room"} auto-off soon`,
        lines: [`Turning off in ${formatRemaining(timer.expiresAt)}.`],
        tone: "warning",
        toneBg: "bg-yellow-light",
      });
    }
  }

  for (const unit of units) {
    if (!unit.online || isClimateStale(unit.fetchedAt)) {
      suggestions.push({
        id: `offline-${unit.id}`,
        icon: "📡",
        headline: `${unit.name} unreachable`,
        lines: ["Check the unit’s Wi‑Fi / Smart M-Air connection."],
        tone: "danger",
        toneBg: "bg-danger-light",
      });
      continue;
    }

    if (
      unit.indoorTemp != null &&
      unit.outdoorTemp != null &&
      unit.power &&
      unit.mode === "cool" &&
      unit.outdoorTemp <= unit.indoorTemp - 3
    ) {
      suggestions.push({
        id: `natural-${unit.id}`,
        icon: "🌬️",
        headline: "Natural cooling?",
        lines: [
          `Outside is cooler than ${unit.name}. Consider opening a window and switching the AC off.`,
        ],
        tone: "energy",
        toneBg: "bg-mint-light",
      });
    }

    if (
      unit.indoorTemp != null &&
      unit.indoorTemp >= 28 &&
      hour >= 20 &&
      hour <= 23 &&
      unit.name.toLowerCase().includes("bed") &&
      !unit.power
    ) {
      suggestions.push({
        id: `bedtime-${unit.id}`,
        icon: "🛏️",
        headline: "Bedtime comfort",
        lines: [
          `${unit.name} is ${unit.indoorTemp}° and bedtime is near. Cool it before sleep?`,
        ],
        tone: "comfort",
        toneBg: "bg-lavender-light",
      });
    }

    if (
      unit.power &&
      unit.indoorTemp != null &&
      Math.abs(unit.indoorTemp - unit.targetTemp) <= 0.6
    ) {
      suggestions.push({
        id: `target-${unit.id}`,
        icon: "✓",
        headline: `${unit.name} at target`,
        lines: ["Room is within the setpoint range."],
        tone: "info",
        toneBg: "bg-info-light",
      });
    }
  }

  for (const insight of options?.historyInsights ?? []) {
    if (suggestions.length >= 3) break;
    if (!insight.id.startsWith("hot-") && !insight.id.startsWith("cool-rate-")) {
      continue;
    }
    suggestions.push({
      id: `hist-${insight.id}`,
      icon: "📊",
      headline: insight.headline,
      lines: [insight.body],
      tone: "info",
      toneBg: insight.toneBg.includes("mint")
        ? "bg-mint-light"
        : insight.toneBg.includes("yellow")
          ? "bg-yellow-light"
          : "bg-lavender-light",
    });
  }

  return dedupeSuggestions(suggestions).slice(0, 3);
}

function dedupeSuggestions(items: ClimateSuggestion[]) {
  const seen = new Set<string>();
  const out: ClimateSuggestion[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}
