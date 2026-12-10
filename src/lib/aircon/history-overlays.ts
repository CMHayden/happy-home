import { getCommandSources } from "@/lib/aircon/command-source";
import { listRecentExecutions } from "@/lib/aircon/schedule-store";
import { getActiveTimers, getRecentFailedTimers } from "@/lib/aircon/timers";

export type HistoryOverlayEvent = {
  id: string;
  at: string;
  kind: "schedule" | "preset" | "manual" | "timer" | "unknown";
  label: string;
  confirmed: boolean;
  unitId?: string;
};

export function getHistoryOverlayEvents(options?: {
  sinceIso?: string;
}): HistoryOverlayEvent[] {
  const since = options?.sinceIso
    ? Date.parse(options.sinceIso)
    : Date.now() - 7 * 24 * 60 * 60 * 1000;

  const events: HistoryOverlayEvent[] = [];

  for (const row of getCommandSources()) {
    const at = Date.parse(row.at);
    if (!Number.isFinite(at) || at < since) continue;
    const kind =
      row.source === "preset" ||
      row.source === "schedule" ||
      row.source === "manual" ||
      row.source === "timer"
        ? row.source
        : "unknown";
    events.push({
      id: `cmd-${row.unitId}-${row.at}`,
      at: row.at,
      kind,
      label: row.detail ? `${row.source}: ${row.detail}` : row.source,
      confirmed: true,
      unitId: row.unitId,
    });
  }

  for (const row of listRecentExecutions(80)) {
    const at = Date.parse(row.intendedAt);
    if (!Number.isFinite(at) || at < since) continue;
    events.push({
      id: `sched-${row.occurrenceKey}`,
      at: row.intendedAt,
      kind: "schedule",
      label: `Schedule ${row.actionKind} · ${row.status}`,
      confirmed: row.status === "completed",
    });
  }

  for (const timer of [...getActiveTimers(), ...getRecentFailedTimers()]) {
    const at = Date.parse(timer.expiresAt);
    if (!Number.isFinite(at) || at < since) continue;
    events.push({
      id: `timer-${timer.id}`,
      at: timer.expiresAt,
      kind: "timer",
      label:
        timer.status === "failed"
          ? `Timer failed${timer.lastError ? `: ${timer.lastError}` : ""}`
          : "Timer expiry",
      confirmed: timer.status === "completed" || timer.status === "failed",
      unitId: timer.unitId,
    });
  }

  return events.sort((a, b) => a.at.localeCompare(b.at));
}
