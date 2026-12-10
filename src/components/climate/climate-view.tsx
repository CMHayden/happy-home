"use client";

import {
  History,
  LayoutGrid,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Timer,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  applyClimatePresetAction,
  cancelAirconSelfCleanAction,
  cancelClimateTimerAction,
  changeAirconFan,
  changeAirconHorizontalAirflow,
  changeAirconMode,
  changeAirconTemp,
  changeAirconThreeDAuto,
  changeAirconVerticalAirflow,
  deleteClimateAutomationAction,
  deleteClimatePresetAction,
  deleteClimateScheduleAction,
  dryRunClimateAutomationAction,
  duplicateClimatePresetAction,
  duplicateClimateScheduleAction,
  pinClimatePresetAction,
  queryClimateHistoryAction,
  refreshAirconStatuses,
  reorderPinnedPresetsAction,
  restoreDefaultPresetsAction,
  runClimateScheduleNowAction,
  saveClimateAutomationAction,
  saveClimatePresetAction,
  saveClimateScheduleAction,
  setClimateAutomationEnabledAction,
  setClimateScheduleEnabledAction,
  setClimateTimerAction,
  toggleAirconPower,
} from "@/app/actions/aircon";
import {
  ClimateAutomationsPanel,
  type AutomationDashboardView,
} from "@/components/climate/climate-automations";
import { ClimateDiagnostics } from "@/components/climate/climate-diagnostics";
import { ClimateHistoryPanel } from "@/components/climate/climate-history";
import { ClimatePresets } from "@/components/climate/climate-presets";
import { ClimateQuickActions } from "@/components/climate/climate-quick-actions";
import { ClimateRoomCard } from "@/components/climate/climate-room-card";
import {
  ClimateSchedulesPanel,
  type ScheduleDashboardView,
} from "@/components/climate/climate-schedules";
import { ClimateSuggestions } from "@/components/climate/climate-suggestions";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { HistoryDashboardData } from "@/lib/aircon/analytics";
import type { HistoryOverlayEvent } from "@/lib/aircon/history-overlays";
import type { ClimatePresetRecord } from "@/lib/aircon/preset-types";
import { buildClimateSuggestions } from "@/lib/aircon/suggestions";
import { formatSyncTime } from "@/lib/aircon/theme";
import type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
import type {
  AirconFanSpeed,
  AirconMode,
  AirconUnitStatus,
} from "@/lib/aircon/types";
type ClimateTab =
  | "overview"
  | "presets"
  | "history"
  | "schedules"
  | "automations";

type WorkerHealthStatus = {
  online: boolean;
  lastSeenAt: string | null;
  lastHistoryAt: string | null;
  lastTimerAt: string | null;
  lastScheduleAt?: string | null;
  detail: string | null;
  ageMs: number | null;
};

type ClimateViewProps = {
  units: AirconUnitStatus[];
  configured: boolean;
  history: HistoryDashboardData | null;
  timers: ClimateTimerRecord[];
  workerHealth: WorkerHealthStatus;
  presets: ClimatePresetRecord[];
  pinnedPresets: ClimatePresetRecord[];
  scheduleDashboard: ScheduleDashboardView | null;
  automationDashboard: AutomationDashboardView | null;
  historyOverlays?: HistoryOverlayEvent[];
};

const TABS: { id: ClimateTab; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "presets", label: "Presets", Icon: RefreshCw },
  { id: "history", label: "History", Icon: History },
  { id: "schedules", label: "Schedules", Icon: Timer },
  { id: "automations", label: "Auto", Icon: Sparkles },
];

export function ClimateView({
  units,
  configured,
  history,
  timers,
  workerHealth,
  presets,
  pinnedPresets,
  scheduleDashboard,
  automationDashboard,
  historyOverlays = [],
}: ClimateViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusRoom = searchParams.get("room");
  const [tab, setTab] = useState<ClimateTab>("overview");
  const [pending, startTransition] = useTransition();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [dryRunMessage, setDryRunMessage] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const unit of units) {
      initial[unit.id] = Boolean(focusRoom === unit.id || unit.power);
    }
    return initial;
  });
  const [focusApplied, setFocusApplied] = useState<string | null>(
    () => focusRoom,
  );

  // Adjust state when the ?room= deep-link changes (React-approved prop sync).
  if (focusRoom && focusRoom !== focusApplied) {
    setFocusApplied(focusRoom);
    setTab("overview");
    setExpanded((current) => ({ ...current, [focusRoom]: true }));
  } else if (!focusRoom && focusApplied) {
    setFocusApplied(null);
  }

  const activeTimers = useMemo(
    () =>
      timers.filter(
        (timer) => timer.status === "pending" || timer.status === "claimed",
      ),
    [timers],
  );

  const timerByUnit = useMemo(() => {
    const map = new Map<string, ClimateTimerRecord>();
    for (const timer of activeTimers) map.set(timer.unitId, timer);
    return map;
  }, [activeTimers]);

  const displayExpanded =
    focusRoom != null
      ? { ...expanded, [focusRoom]: true }
      : expanded;

  useEffect(() => {
    const onFocus = () => {
      startTransition(async () => {
        await refreshAirconStatuses();
        router.refresh();
      });
    };
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(onFocus, 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [router]);

  const poweredOn = units.filter((unit) => unit.online && unit.power).length;
  const lastSync = useMemo(() => {
    const times = units
      .map((unit) => unit.fetchedAt)
      .filter((value): value is number => typeof value === "number");
    if (times.length === 0) return null;
    return Math.max(...times);
  }, [units]);

  const suggestions = useMemo(
    () =>
      buildClimateSuggestions(units, {
        timers,
        historyInsights: history?.insights,
        upcomingSchedule: scheduleDashboard?.next
          ? {
              name: scheduleDashboard.next.schedule.name,
              intendedAt: scheduleDashboard.next.intendedAt,
              actionKind: scheduleDashboard.next.actionKind,
            }
          : null,
        scheduleConflicts: scheduleDashboard?.conflicts.length ?? 0,
        recentScheduleFailures: scheduleDashboard?.recent.filter(
          (row) => row.status === "failed",
        ).length,
        automationHints: automationDashboard?.automations
          .filter((row) => row.automation.enabled)
          .slice(0, 3)
          .map((row) => ({
            id: `auto-${row.automation.id}`,
            headline: row.automation.name,
            line:
              row.nextPlanned
                ? `Next ${new Date(row.nextPlanned).toLocaleTimeString("en-AU", {
                    timeZone: "Australia/Perth",
                    hour: "numeric",
                    minute: "2-digit",
                  })}`
                : row.statusLabel,
            tone:
              row.automation.triggerType === "adaptive_comfort"
                ? ("comfort" as const)
                : row.automation.triggerType.startsWith("weather")
                  ? ("weather" as const)
                  : ("info" as const),
          })),
        recentAutomationFailures: automationDashboard?.recent.filter(
          (row) => row.status === "failed",
        ).length,
      }),
    [units, timers, history?.insights, scheduleDashboard, automationDashboard],
  );

  function run(
    key: string,
    action: () => Promise<
      { ok: true; message?: string } | { ok: false; error: string }
    >,
  ) {
    setError(undefined);
    setMessage(undefined);
    setPendingKey(key);
    startTransition(async () => {
      const result = await action();
      setPendingKey(null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.message) setMessage(result.message);
      router.refresh();
    });
  }

  if (!configured) {
    return (
      <div className="flex flex-col gap-5">
        <header>
          <p className={metaLabel}>House · Comfort</p>
          <h1 className={`${sectionHeading} text-2xl`}>Climate</h1>
        </header>
        <section className={`bg-lavender-light p-4 ${chunkyCard}`}>
          <p className="text-sm font-semibold text-ink/80">
            Add your Smart M-Air unit LAN IPs to{" "}
            <code className="font-bold">.env.local</code> (
            <code className="font-bold">AIRCON_1_HOST</code>,{" "}
            <code className="font-bold">AIRCON_2_HOST</code>) and restart the
            app.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className={metaLabel}>House · Comfort</p>
          <h1 className={`${sectionHeading} text-2xl`}>Climate</h1>
          <p className="mt-1 text-xs font-semibold text-muted">
            Synced {formatSyncTime(lastSync)} · {poweredOn}/{units.length} on
          </p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => run("refresh", () => refreshAirconStatuses())}
          className={`inline-flex size-11 items-center justify-center rounded-lg border-[3px] border-border bg-surface disabled:opacity-60 ${pressable}`}
          aria-label="Refresh climate"
        >
          {pending && pendingKey === "refresh" ? (
            <LoaderCircle className="size-5 animate-spin" strokeWidth={2.5} />
          ) : (
            <RefreshCw className="size-5" strokeWidth={2.5} />
          )}
        </button>
      </header>

      {!workerHealth.online ? (
        <p className={`bg-warning px-4 py-3 text-sm font-semibold text-ink ${chunkyCard}`}>
          Climate background service is offline. Live controls still work, but
          timers, schedules and history collection may be unavailable.
        </p>
      ) : null}

      <nav className={`grid grid-cols-5 overflow-hidden bg-surface ${chunkyCard}`}>
        {TABS.map((entry, index) => {
          const selected = tab === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => setTab(entry.id)}
              className={`flex min-h-11 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[0.55rem] font-extrabold tracking-wide uppercase ${
                index > 0 ? "border-l-[3px] border-border/20" : ""
              } ${selected ? "bg-lavender-light text-ink" : "text-muted"}`}
            >
              <entry.Icon className="size-3.5" strokeWidth={2.5} />
              {entry.label}
            </button>
          );
        })}
      </nav>

      {error ? (
        <p className="rounded-md border-2 border-border bg-danger-light px-3 py-2 text-sm font-semibold text-danger-dark">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-md border-2 border-border bg-mint-light px-3 py-2 text-sm font-semibold text-ink">
          {message}
        </p>
      ) : null}

      {tab === "overview" ? (
        <div className="flex flex-col gap-4">
          <ClimateQuickActions
            presets={pinnedPresets}
            pending={pending}
            pendingId={pendingKey}
            onApply={(presetId) =>
              run(presetId, () => applyClimatePresetAction(presetId))
            }
            manageHref="#"
          />
          <button
            type="button"
            onClick={() => setTab("presets")}
            className={`text-left text-xs font-extrabold tracking-wide text-muted uppercase underline ${pressable}`}
          >
            Manage presets
          </button>
          {scheduleDashboard?.next ? (
            <p className={`bg-lavender-light px-4 py-3 text-sm font-semibold ${chunkyCard}`}>
              Next: {scheduleDashboard.next.schedule.name} ·{" "}
              {new Intl.DateTimeFormat("en-AU", {
                timeZone: "Australia/Perth",
                weekday: "short",
                hour: "numeric",
                minute: "2-digit",
              }).format(new Date(scheduleDashboard.next.intendedAt))}{" "}
              ({scheduleDashboard.next.actionKind})
            </p>
          ) : null}
          {units.map((unit) => (
            <ClimateRoomCard
              key={unit.id}
              unit={unit}
              expanded={displayExpanded[unit.id] ?? false}
              pending={pending && pendingKey?.startsWith(unit.id)}
              timer={timerByUnit.get(unit.id) ?? null}
              onToggleExpand={() =>
                setExpanded((current) => ({
                  ...current,
                  [unit.id]: !current[unit.id],
                }))
              }
              onPower={(power) =>
                run(`${unit.id}:power`, () => toggleAirconPower(unit.id, power))
              }
              onMode={(mode: AirconMode) =>
                run(`${unit.id}:mode`, () => changeAirconMode(unit.id, mode))
              }
              onFan={(fan: AirconFanSpeed) =>
                run(`${unit.id}:fan`, () => changeAirconFan(unit.id, fan))
              }
              onTemp={(temp) =>
                run(`${unit.id}:temp`, () => changeAirconTemp(unit.id, temp))
              }
              onSetTimer={(minutes) =>
                run(`${unit.id}:timer`, () =>
                  setClimateTimerAction(unit.id, minutes),
                )
              }
              onCancelTimer={() =>
                run(`${unit.id}:timer-cancel`, () =>
                  cancelClimateTimerAction(unit.id),
                )
              }
              onVerticalAirflow={(windUd) =>
                run(`${unit.id}:wind-ud`, () =>
                  changeAirconVerticalAirflow(unit.id, windUd),
                )
              }
              onHorizontalAirflow={(windLr) =>
                run(`${unit.id}:wind-lr`, () =>
                  changeAirconHorizontalAirflow(unit.id, windLr),
                )
              }
              onThreeDAuto={(enabled) =>
                run(`${unit.id}:3d`, () =>
                  changeAirconThreeDAuto(unit.id, enabled),
                )
              }
              onCancelSelfClean={() =>
                run(`${unit.id}:self-clean`, () =>
                  cancelAirconSelfCleanAction(unit.id),
                )
              }
            />
          ))}
          <ClimateSuggestions suggestions={suggestions} />
          <ClimateDiagnostics units={units} workerHealth={workerHealth} />
        </div>
      ) : null}

      {tab === "presets" ? (
        <ClimatePresets
          presets={presets}
          units={units}
          pending={pending}
          pendingId={pendingKey}
          onApply={(presetId) =>
            run(presetId, () => applyClimatePresetAction(presetId))
          }
          onSave={(input, applyAfter) =>
            run(input.id ?? "new-preset", () =>
              saveClimatePresetAction(input, applyAfter),
            )
          }
          onDuplicate={(presetId) =>
            run(`dup-${presetId}`, () => duplicateClimatePresetAction(presetId))
          }
          onDelete={(presetId) =>
            run(`del-${presetId}`, () => deleteClimatePresetAction(presetId))
          }
          onPin={(presetId, pinned) =>
            run(`pin-${presetId}`, () => pinClimatePresetAction(presetId, pinned))
          }
          onReorderPins={(orderedIds) =>
            run("reorder-pins", () => reorderPinnedPresetsAction(orderedIds))
          }
          onRestoreDefaults={() =>
            run("restore-defaults", () => restoreDefaultPresetsAction())
          }
        />
      ) : null}

      {tab === "history" && history ? (
        <ClimateHistoryPanel
          units={units.map((unit) => ({ id: unit.id, name: unit.name }))}
          initial={history}
          workerHealth={workerHealth}
          overlays={historyOverlays}
          onQuery={async (range, unitId) => {
            const result = await queryClimateHistoryAction(range, unitId);
            if ("error" in result) {
              throw new Error(result.error);
            }
            return result;
          }}
        />
      ) : null}

      {tab === "schedules" && scheduleDashboard ? (
        <ClimateSchedulesPanel
          dashboard={scheduleDashboard}
          units={units}
          presets={presets}
          pending={pending}
          pendingId={pendingKey}
          workerOnline={workerHealth.online}
          onSave={(input) =>
            run(
              input.id ? `sched-${input.id}` : "sched-new",
              () => saveClimateScheduleAction(input),
            )
          }
          onDuplicate={(id) =>
            run(`sched-dup-${id}`, () => duplicateClimateScheduleAction(id))
          }
          onDelete={(id) =>
            run(`sched-del-${id}`, () => deleteClimateScheduleAction(id))
          }
          onToggle={(id, enabled) =>
            run(`sched-toggle-${id}`, () =>
              setClimateScheduleEnabledAction(id, enabled),
            )
          }
          onRunNow={(id) =>
            run(`sched-run-${id}`, () => runClimateScheduleNowAction(id))
          }
        />
      ) : null}

      {tab === "automations" && automationDashboard ? (
        <ClimateAutomationsPanel
          units={units}
          dashboard={automationDashboard}
          pending={pending}
          dryRunMessage={dryRunMessage}
          onSave={(input) =>
            run(
              input.id ? `auto-${input.id}` : "auto-new",
              () => saveClimateAutomationAction(input),
            )
          }
          onToggle={(id, enabled) =>
            run(`auto-toggle-${id}`, () =>
              setClimateAutomationEnabledAction(id, enabled),
            )
          }
          onDelete={(id) =>
            run(`auto-del-${id}`, () => deleteClimateAutomationAction(id))
          }
          onDryRun={(id) => {
            setDryRunMessage(null);
            run(`auto-dry-${id}`, async () => {
              const result = await dryRunClimateAutomationAction(id);
              if (result.ok) {
                const lines =
                  result.dryRun?.evaluations
                    .map(
                      (e) =>
                        `${e.unitId ?? "house"}: ${e.decision} — ${e.reasons.join("; ")}`,
                    )
                    .join(" · ") ?? result.message;
                setDryRunMessage(lines ?? null);
              }
              return result;
            });
          }}
        />
      ) : null}
    </div>
  );
}
