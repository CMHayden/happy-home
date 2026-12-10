import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ClimateView } from "@/components/climate/climate-view";
import { getAirconStatuses, isAirconConfigured } from "@/lib/aircon";
import { getHistoryDashboard } from "@/lib/aircon/history";
import { getHistoryOverlayEvents } from "@/lib/aircon/history-overlays";
import {
  listClimatePresets,
  listPinnedPresets,
} from "@/lib/aircon/preset-store";
import { getAutomationDashboard } from "@/lib/aircon/automation-store";
import { getScheduleDashboard } from "@/lib/aircon/schedule-store";
import {
  getActiveTimers,
  getRecentFailedTimers,
} from "@/lib/aircon/timers";
import { getWorkerHealth } from "@/lib/aircon/worker-health";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getRecipes } from "@/lib/recipes";
import { getSession } from "@/lib/session";
import { getUsernames } from "@/lib/users";

export async function ClimatePage() {
  const session = await getSession();
  if (!session) redirect("/");

  const configured = isAirconConfigured();
  const [
    usernames,
    choreTemplates,
    recipes,
    units,
    history,
    timers,
    workerHealth,
    presets,
    pinnedPresets,
    scheduleDashboard,
    automationDashboard,
    historyOverlays,
  ] = await Promise.all([
    Promise.resolve(getUsernames()),
    Promise.resolve(getChoreTemplates()),
    Promise.resolve(getRecipes()),
    configured ? getAirconStatuses() : Promise.resolve([]),
    configured
      ? Promise.resolve(getHistoryDashboard({ range: "24h", unitId: "all" }))
      : Promise.resolve(null),
    configured
      ? Promise.resolve([...getActiveTimers(), ...getRecentFailedTimers()])
      : Promise.resolve([]),
    Promise.resolve(getWorkerHealth()),
    configured
      ? Promise.resolve(listClimatePresets())
      : Promise.resolve([]),
    configured
      ? Promise.resolve(listPinnedPresets(3))
      : Promise.resolve([]),
    configured
      ? Promise.resolve(getScheduleDashboard())
      : Promise.resolve(null),
    configured
      ? Promise.resolve(getAutomationDashboard())
      : Promise.resolve(null),
    configured
      ? Promise.resolve(getHistoryOverlayEvents())
      : Promise.resolve([]),
  ]);

  return (
    <AppShell
      usernames={usernames}
      currentUsername={session.username}
      choreTemplates={choreTemplates}
      recipes={recipes}
    >
      <div className="min-h-dvh bg-background">
        <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-28 pt-6">
          <Suspense fallback={<ClimateFallback />}>
            <ClimateView
              units={units}
              configured={configured}
              history={history}
              timers={timers}
              workerHealth={workerHealth}
              presets={presets}
              pinnedPresets={pinnedPresets}
              scheduleDashboard={scheduleDashboard}
              automationDashboard={automationDashboard}
              historyOverlays={historyOverlays}
            />
          </Suspense>
        </main>
      </div>
    </AppShell>
  );
}

function ClimateFallback() {
  return (
    <div className="rounded-xl border-[3px] border-ink bg-surface p-4 text-sm font-semibold text-muted">
      Loading climate…
    </div>
  );
}
