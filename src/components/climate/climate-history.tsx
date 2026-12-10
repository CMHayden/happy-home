"use client";

import { useMemo, useState } from "react";
import { ClimateHistoryChart } from "@/components/climate/climate-history-chart";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import {
  formatDurationMs,
  type ClimateReadingPoint,
  type HistoryDashboardData,
  type HistoryRange,
} from "@/lib/aircon/analytics";
import type { HistoryOverlayEvent } from "@/lib/aircon/history-overlays";

type WorkerHealthStatus = {
  online: boolean;
  lastSeenAt: string | null;
  lastHistoryAt: string | null;
  lastTimerAt: string | null;
  detail: string | null;
  ageMs: number | null;
};

const ROOM_COLORS = [
  "var(--color-lavender-dark)",
  "var(--color-mint-dark)",
  "var(--color-rain)",
  "var(--color-orange)",
];

type ClimateHistoryProps = {
  units: { id: string; name: string }[];
  initial: HistoryDashboardData;
  workerHealth: WorkerHealthStatus;
  overlays?: HistoryOverlayEvent[];
  onQuery: (
    range: HistoryRange,
    unitId: string,
  ) => Promise<HistoryDashboardData>;
};

export function ClimateHistoryPanel({
  units,
  initial,
  workerHealth,
  overlays = [],
  onQuery,
}: ClimateHistoryProps) {
  const [range, setRange] = useState<HistoryRange>(initial.range);
  const [room, setRoom] = useState<string>("all");
  const [dashboard, setDashboard] = useState(initial);
  const [pending, setPending] = useState(false);

  async function reload(nextRange: HistoryRange, nextRoom: string) {
    setPending(true);
    try {
      const next = await onQuery(nextRange, nextRoom);
      setDashboard(next);
    } finally {
      setPending(false);
    }
  }

  const comparison = useMemo(() => {
    if (room !== "all" || units.length < 2) return undefined;
    return units.map((unit, index) => ({
      unitId: unit.id,
      name: unit.name,
      color: ROOM_COLORS[index % ROOM_COLORS.length],
    }));
  }, [room, units]);

  const aggregateStats = dashboard.stats;
  const primary = useMemo(() => {
    if (aggregateStats.length === 0) return null;
    if (aggregateStats.length === 1) return aggregateStats[0].stats;
    const indoors = aggregateStats
      .map((row) => row.stats.avgIndoor)
      .filter((v): v is number => v != null);
    const maxes = aggregateStats
      .map((row) => row.stats.maxIndoor)
      .filter((v): v is number => v != null);
    const mins = aggregateStats
      .map((row) => row.stats.minIndoor)
      .filter((v): v is number => v != null);
    const outdoors = aggregateStats
      .map((row) => row.stats.avgOutdoor)
      .filter((v): v is number => v != null);
    const comforts = aggregateStats
      .map((row) => row.stats.comfortPct)
      .filter((v): v is number => v != null);
    return {
      avgIndoor: indoors.length
        ? indoors.reduce((a, b) => a + b, 0) / indoors.length
        : null,
      maxIndoor: maxes.length ? Math.max(...maxes) : null,
      minIndoor: mins.length ? Math.min(...mins) : null,
      avgOutdoor: outdoors.length
        ? outdoors.reduce((a, b) => a + b, 0) / outdoors.length
        : null,
      comfortPct: comforts.length
        ? comforts.reduce((a, b) => a + b, 0) / comforts.length
        : null,
      poweredOnMs: aggregateStats.reduce(
        (sum, row) => sum + row.stats.poweredOnMs,
        0,
      ),
    };
  }, [aggregateStats]);

  return (
    <div className={`flex flex-col gap-4 ${pending ? "opacity-70" : ""}`}>
      {!workerHealth.online ? (
        <p className={`bg-warning px-4 py-3 text-sm font-semibold text-ink ${chunkyCard}`}>
          Climate background service is offline. Live controls still work, but
          timers and history collection may be unavailable.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(["24h", "7d", "30d"] as HistoryRange[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setRange(value);
              void reload(value, room);
            }}
            className={`min-h-11 rounded-md border-2 border-border px-3 py-2 text-sm font-semibold uppercase ${pressable} ${
              range === value ? "bg-lavender" : "bg-surface"
            }`}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setRoom("all");
            void reload(range, "all");
          }}
          className={`min-h-11 rounded-md border-2 border-border px-3 py-2 text-sm font-semibold ${pressable} ${
            room === "all" ? "bg-mint" : "bg-surface"
          }`}
        >
          All rooms
        </button>
        {units.map((unit) => (
          <button
            key={unit.id}
            type="button"
            onClick={() => {
              setRoom(unit.id);
              void reload(range, unit.id);
            }}
            className={`min-h-11 rounded-md border-2 border-border px-3 py-2 text-sm font-semibold ${pressable} ${
              room === unit.id ? "bg-mint" : "bg-surface"
            }`}
          >
            {unit.name}
          </button>
        ))}
      </div>

      {dashboard.emptyReason ? (
        <section className={`bg-surface p-4 ${chunkyCard}`}>
          <h2 className={`${sectionHeading} text-sm`}>History</h2>
          <p className="mt-2 text-sm font-semibold text-ink/70">
            {dashboard.emptyReason === "collecting"
              ? "Collecting temperature data. Keep `npm run climate:worker` running."
              : dashboard.emptyReason === "insufficient"
                ? "Not enough history yet."
                : "History collection is currently unavailable."}
          </p>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <StatCard
              label="Avg indoor"
              value={fmtTemp(primary?.avgIndoor)}
              className="bg-lavender-light"
            />
            <StatCard
              label="Highest"
              value={fmtTemp(primary?.maxIndoor)}
              className="bg-peach"
            />
            <StatCard
              label="Lowest"
              value={fmtTemp(primary?.minIndoor)}
              className="bg-sky-light"
            />
            <StatCard
              label="Powered on"
              value={formatDurationMs(
                aggregateStats.reduce(
                  (sum, row) => sum + row.stats.poweredOnMs,
                  0,
                ),
              )}
              className="bg-yellow-light"
            />
            <StatCard
              label="In comfort"
              value={
                primary?.comfortPct == null
                  ? "—"
                  : `${Math.round(primary.comfortPct)}%`
              }
              className="bg-mint-light"
            />
            <StatCard
              label="Avg outdoor"
              value={fmtTemp(primary?.avgOutdoor)}
              className="bg-surface"
            />
          </div>

          <ClimateHistoryChart
            points={dashboard.chartPoints}
            range={range}
            overlays={overlays}
          />

          {comparison ? (
            <ClimateHistoryChart
              title="Room comparison"
              points={dashboard.chartPoints}
              range={range}
              comparison={comparison}
            />
          ) : null}

          <section className={`bg-surface p-4 ${chunkyCard}`}>
            <p className={metaLabel}>Usage</p>
            <ul className="mt-3 flex flex-col gap-3">
              {aggregateStats.map((row) => {
                const maxPower = Math.max(
                  ...aggregateStats.map((item) => item.stats.poweredOnMs),
                  1,
                );
                const pct = (row.stats.poweredOnMs / maxPower) * 100;
                return (
                  <li key={row.unitId}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs font-extrabold tracking-wide text-ink uppercase">
                      <span>{row.name}</span>
                      <span>
                        {formatDurationMs(row.stats.poweredOnMs)}
                        {row.stats.dominantMode
                          ? ` · ${row.stats.dominantMode}`
                          : ""}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-md border-2 border-border bg-grey-100">
                      <div
                        className="h-full bg-lavender"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {row.stats.avgTargetWhileOn != null ? (
                      <p className="mt-1 text-xs font-semibold text-muted">
                        Avg target while on{" "}
                        {row.stats.avgTargetWhileOn.toFixed(1)}°
                      </p>
                    ) : null}
                    {row.stats.compressorDemandMs > 0 ? (
                      <p className="mt-1 text-xs font-semibold text-muted">
                        Observed compressor demand{" "}
                        {formatDurationMs(row.stats.compressorDemandMs)}
                        {row.stats.defrostMs > 0
                          ? ` · defrost ${formatDurationMs(row.stats.defrostMs)}`
                          : ""}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <DailyUsage points={dashboard.points} />
          </section>

          {dashboard.insights.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h2 className={`${sectionHeading} text-sm`}>Insights</h2>
              {dashboard.insights.map((insight) => (
                <div
                  key={insight.id}
                  className={`px-4 py-3 ${chunkyCard} ${insight.toneBg}`}
                >
                  <p className="text-sm font-extrabold tracking-wide text-ink uppercase">
                    {insight.headline}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink/70">
                    {insight.body}
                  </p>
                </div>
              ))}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className: string;
}) {
  return (
    <div className={`rounded-lg border-2 border-border p-3 ${className}`}>
      <p className="text-[0.65rem] font-extrabold tracking-wide text-muted uppercase">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl tracking-wide text-ink">
        {value}
      </p>
    </div>
  );
}

function fmtTemp(value: number | null | undefined) {
  if (value == null) return "—";
  return `${value.toFixed(1)}°`;
}

function DailyUsage({ points }: { points: ClimateReadingPoint[] }) {
  const days = useMemo(() => {
    const map = new Map<string, number>();
    const sorted = [...points].sort((a, b) =>
      a.recordedAt.localeCompare(b.recordedAt),
    );
    for (let i = 0; i < sorted.length; i++) {
      const reading = sorted[i];
      const next = sorted[i + 1];
      if (!reading.power) continue;
      const intervalMs = next
        ? Math.min(
            20 * 60 * 1000,
            Math.max(
              0,
              Date.parse(next.recordedAt) - Date.parse(reading.recordedAt),
            ),
          )
        : 5 * 60 * 1000;
      const day = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Australia/Perth",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(reading.recordedAt));
      map.set(day, (map.get(day) ?? 0) + intervalMs);
    }
    return [...map.entries()].slice(-7);
  }, [points]);

  if (days.length === 0) return null;
  const max = Math.max(...days.map(([, ms]) => ms), 1);

  return (
    <div className="mt-4 border-t-2 border-border/20 pt-3">
      <p className="text-[0.65rem] font-extrabold tracking-wide text-muted uppercase">
        Daily powered-on
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {days.map(([day, ms]) => (
          <li key={day}>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-ink">
              <span>{day}</span>
              <span>{formatDurationMs(ms)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-md border-2 border-border bg-grey-100">
              <div
                className="h-full bg-mint"
                style={{ width: `${(ms / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
