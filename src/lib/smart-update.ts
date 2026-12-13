import "server-only";
import {
  getAirconStatuses,
  isAirconConfigured,
} from "@/lib/aircon";
import { buildClimateSuggestions } from "@/lib/aircon/suggestions";

export type SmartUpdate = {
  icon: string;
  headline: string;
  lines: string[];
};

/**
 * Smart update for home/wallpage. Weather-based chore rescheduling is
 * intentionally disabled — forecasts often show rain while the day stays
 * dry enough for laundry / outdoor chores. Climate suggestions remain.
 */
export async function applySmartWeatherUpdates(): Promise<SmartUpdate> {
  if (isAirconConfigured()) {
    const [
      { getActiveTimers, getRecentFailedTimers },
      { getHistoryDashboard },
      { getScheduleDashboard },
    ] = await Promise.all([
      import("@/lib/aircon/timers"),
      import("@/lib/aircon/history"),
      import("@/lib/aircon/schedule-store"),
    ]);
    const units = await getAirconStatuses();
    const timers = [...getActiveTimers(), ...getRecentFailedTimers()];
    const history = getHistoryDashboard({ range: "24h", unitId: "all" });
    const schedules = getScheduleDashboard();
    const { getAutomationDashboard } = await import(
      "@/lib/aircon/automation-store"
    );
    const automations = getAutomationDashboard();
    const climate = buildClimateSuggestions(units, {
      timers,
      historyInsights: history.insights,
      upcomingSchedule: schedules.next
        ? {
            name: schedules.next.schedule.name,
            intendedAt: schedules.next.intendedAt,
            actionKind: schedules.next.actionKind,
          }
        : null,
      scheduleConflicts: schedules.conflicts.length,
      recentScheduleFailures: schedules.recent.filter(
        (row) => row.status === "failed",
      ).length,
      recentAutomationFailures: automations.recent.filter(
        (row) => row.status === "failed",
      ).length,
      automationHints: automations.automations
        .filter((row) => row.automation.enabled)
        .slice(0, 2)
        .map((row) => ({
          id: `auto-${row.automation.id}`,
          headline: row.automation.name,
          line: row.nextPlanned
            ? `Next action ${new Date(row.nextPlanned).toLocaleTimeString(
                "en-AU",
                {
                  timeZone: "Australia/Perth",
                  hour: "numeric",
                  minute: "2-digit",
                },
              )}`
            : row.statusLabel,
          tone:
            row.automation.triggerType === "adaptive_comfort"
              ? ("comfort" as const)
              : ("info" as const),
        })),
    });
    const top = climate[0];
    if (top) {
      return {
        icon: top.icon,
        headline: top.headline,
        lines: top.lines,
      };
    }
  }

  return {
    icon: "✓",
    headline: "All clear",
    lines: ["Everything is on track."],
  };
}
