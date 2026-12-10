"use client";

import { useMemo, useState } from "react";
import {
  mergeRoomsForOverviewChart,
  pointsForUnit,
  type ClimateReadingPoint,
  type HistoryRange,
} from "@/lib/aircon/analytics";
import type { HistoryOverlayEvent } from "@/lib/aircon/history-overlays";
import { chunkyCard, metaLabel, pressable } from "@/components/ui/card-styles";

type SeriesKey = "indoor" | "outdoor" | "target";

type ClimateHistoryChartProps = {
  points: ClimateReadingPoint[];
  range?: HistoryRange;
  title?: string;
  comparison?: { unitId: string; name: string; color: string }[];
  overlays?: HistoryOverlayEvent[];
};

const SERIES: { key: SeriesKey; label: string; color: string; dashed?: boolean }[] =
  [
    { key: "indoor", label: "Indoor", color: "var(--color-lavender-dark)" },
    { key: "outdoor", label: "Outdoor", color: "var(--color-orange)" },
    {
      key: "target",
      label: "Target",
      color: "var(--color-ink)",
      dashed: true,
    },
  ];

const OVERLAY_COLORS: Record<HistoryOverlayEvent["kind"], string> = {
  schedule: "var(--color-lavender-dark)",
  preset: "var(--color-mint-dark)",
  manual: "var(--color-ink)",
  timer: "var(--color-orange)",
  unknown: "var(--color-grey-400)",
};

export function ClimateHistoryChart({
  points,
  range = "24h",
  title = "Temperature",
  comparison,
  overlays = [],
}: ClimateHistoryChartProps) {
  const multiRoom = useMemo(() => {
    const ids = new Set(points.map((p) => p.unitId));
    return ids.size > 1;
  }, [points]);

  const [enabled, setEnabled] = useState<Record<SeriesKey, boolean>>({
    indoor: true,
    outdoor: true,
    target: true,
  });
  const [showOverlays, setShowOverlays] = useState(true);
  const [hover, setHover] = useState<number | null>(null);

  const overviewPoints = useMemo(
    () => (comparison ? [] : mergeRoomsForOverviewChart(points, range)),
    [points, range, comparison],
  );

  const comparisonSeries = useMemo(() => {
    if (!comparison) return [];
    return comparison.map((room) => ({
      ...room,
      points: pointsForUnit(points, room.unitId),
    }));
  }, [comparison, points]);

  const timeline = useMemo(() => {
    if (comparison) {
      return comparisonSeries
        .flatMap((series) => series.points)
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
    }
    return overviewPoints;
  }, [comparison, comparisonSeries, overviewPoints]);

  if (timeline.length < 2) {
    return (
      <div className={`bg-surface p-4 ${chunkyCard}`}>
        <p className={metaLabel}>{title}</p>
        <p className="mt-2 text-sm font-semibold text-muted">
          Not enough history yet. Charts fill in as the climate worker records
          snapshots.
        </p>
      </div>
    );
  }

  if (comparison) {
    const drawable = comparisonSeries.filter((series) => series.points.length >= 2);
    if (drawable.length === 0) {
      return (
        <div className={`bg-surface p-4 ${chunkyCard}`}>
          <p className={metaLabel}>{title}</p>
          <p className="mt-2 text-sm font-semibold text-muted">
            Need at least two readings per room to compare. Keep the worker
            running, or pick a longer range.
          </p>
        </div>
      );
    }
  }

  const width = 320;
  const height = 180;
  const pad = { top: 12, right: 12, bottom: 28, left: 40 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const values: number[] = [];
  if (comparison) {
    for (const series of comparisonSeries) {
      for (const point of series.points) {
        if (point.indoorTemp != null) values.push(point.indoorTemp);
      }
    }
  } else {
    for (const point of overviewPoints) {
      if (enabled.indoor && point.indoorTemp != null)
        values.push(point.indoorTemp);
      if (enabled.outdoor && point.outdoorTemp != null)
        values.push(point.outdoorTemp);
      if (enabled.target && point.targetTemp != null)
        values.push(point.targetTemp);
    }
  }

  if (values.length === 0) {
    return (
      <div className={`bg-surface p-4 ${chunkyCard}`}>
        <p className={metaLabel}>{title}</p>
        <p className="mt-2 text-sm font-semibold text-muted">
          No temperature values in this range for the selected series.
        </p>
      </div>
    );
  }

  // Stable Y scale with unique tick labels (0.5° when the range is tight).
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const { min, max, ticks, formatTick } = buildTempAxis(rawMin, rawMax);
  const t0 = Date.parse(timeline[0].recordedAt);
  const t1 = Date.parse(timeline[timeline.length - 1].recordedAt);

  const xFor = (iso: string) =>
    pad.left + ((Date.parse(iso) - t0) / Math.max(1, t1 - t0)) * innerW;
  const yFor = (temp: number) =>
    pad.top + ((max - temp) / Math.max(0.1, max - min)) * innerH;

  function pathForPoints(
    seriesPoints: ClimateReadingPoint[],
    getter: (point: ClimateReadingPoint) => number | null,
  ): string {
    let d = "";
    let drawing = false;
    for (const point of seriesPoints) {
      const value = getter(point);
      if (value == null) {
        drawing = false;
        continue;
      }
      const x = xFor(point.recordedAt);
      const y = yFor(value);
      d += drawing ? ` L ${x} ${y}` : `M ${x} ${y}`;
      drawing = true;
    }
    return d;
  }

  const hoverSource = comparison ? timeline : overviewPoints;
  const hoverPoint = hover != null ? hoverSource[hover] : null;

  const visibleOverlays = showOverlays
    ? overlays.filter((event) => {
        const t = Date.parse(event.at);
        return t >= t0 && t <= t1;
      })
    : [];

  return (
    <div className={`bg-surface p-4 ${chunkyCard}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={metaLabel}>{title}</p>
          {!comparison && multiRoom ? (
            <p className="mt-0.5 text-[0.65rem] font-semibold text-muted">
              House average across rooms
            </p>
          ) : null}
        </div>
        {overlays.length > 0 && !comparison ? (
          <button
            type="button"
            onClick={() => setShowOverlays((value) => !value)}
            className={`rounded-md border-2 border-border px-2 py-1 text-[0.65rem] font-extrabold uppercase ${pressable} ${
              showOverlays ? "bg-lavender-light" : "bg-surface"
            }`}
          >
            {showOverlays ? "Overlays on" : "Overlays off"}
          </button>
        ) : null}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-3 w-full"
        role="img"
        aria-label={title}
      >
        {ticks.map((temp) => {
          const y = yFor(temp);
          return (
            <g key={temp}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="var(--color-grey-200)"
                strokeWidth="1"
              />
              <text
                x={pad.left - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fill="var(--color-muted)"
              >
                {formatTick(temp)}°
              </text>
            </g>
          );
        })}

        {!comparison
          ? overviewPoints.map((point, index) => {
              if (!point.power) return null;
              const x = xFor(point.recordedAt);
              const next = overviewPoints[index + 1];
              const x2 = next ? xFor(next.recordedAt) : x + 2;
              return (
                <rect
                  key={`pwr-${point.recordedAt}-${index}`}
                  x={x}
                  y={pad.top}
                  width={Math.max(1, x2 - x)}
                  height={innerH}
                  fill="var(--color-lavender-light)"
                  opacity="0.35"
                />
              );
            })
          : null}

        {!comparison
          ? SERIES.filter((series) => enabled[series.key]).map((series) => (
              <path
                key={series.key}
                d={pathForPoints(overviewPoints, (point) =>
                  series.key === "indoor"
                    ? point.indoorTemp
                    : series.key === "outdoor"
                      ? point.outdoorTemp
                      : point.targetTemp,
                )}
                fill="none"
                stroke={series.color}
                strokeWidth="2.5"
                strokeDasharray={series.dashed ? "6 4" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))
          : comparisonSeries.map((room) =>
              room.points.length >= 2 ? (
                <path
                  key={room.unitId}
                  d={pathForPoints(room.points, (point) => point.indoorTemp)}
                  fill="none"
                  stroke={room.color}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null,
            )}

        {!comparison
          ? visibleOverlays.map((event) => {
              const x = xFor(event.at);
              return (
                <g key={event.id}>
                  <line
                    x1={x}
                    x2={x}
                    y1={pad.top}
                    y2={pad.top + innerH}
                    stroke={OVERLAY_COLORS[event.kind]}
                    strokeWidth={event.confirmed ? 2 : 1.5}
                    strokeDasharray={event.confirmed ? undefined : "3 3"}
                    opacity={0.7}
                  />
                </g>
              );
            })
          : null}

        {hoverSource.map((point, index) => (
          <circle
            key={`hit-${index}`}
            cx={xFor(point.recordedAt)}
            cy={pad.top + innerH / 2}
            r={10}
            fill="transparent"
            onMouseEnter={() => setHover(index)}
            onMouseLeave={() => setHover(null)}
          />
        ))}

        {hoverPoint ? (
          <line
            x1={xFor(hoverPoint.recordedAt)}
            x2={xFor(hoverPoint.recordedAt)}
            y1={pad.top}
            y2={pad.top + innerH}
            stroke="var(--color-muted)"
            strokeDasharray="3 3"
          />
        ) : null}
      </svg>

      {hoverPoint ? (
        <p className="mt-2 text-xs font-semibold text-ink/80">
          {formatLocal(hoverPoint.recordedAt)}
          {comparison
            ? ` · ${hoverPoint.unitId}`
            : multiRoom
              ? " · house avg"
              : ""}
          {" · "}in {fmt(hoverPoint.indoorTemp)}
          {!comparison ? (
            <>
              {" · "}out {fmt(hoverPoint.outdoorTemp)}
              {" · "}target {fmt(hoverPoint.targetTemp)}
            </>
          ) : null}
          {" · "}
          {hoverPoint.power ? hoverPoint.mode ?? "on" : "off"}
        </p>
      ) : null}

      {!comparison ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {SERIES.map((series) => (
            <button
              key={series.key}
              type="button"
              onClick={() =>
                setEnabled((current) => ({
                  ...current,
                  [series.key]: !current[series.key],
                }))
              }
              className={`rounded-md border-2 border-border px-2 py-1 text-[0.65rem] font-extrabold tracking-wide uppercase ${
                enabled[series.key]
                  ? "bg-lavender-light"
                  : "bg-grey-100 text-muted"
              }`}
            >
              {series.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {comparisonSeries.map((room) => (
            <span
              key={room.unitId}
              className="rounded-md border-2 border-border bg-surface px-2 py-1 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase"
              style={{ borderColor: room.color }}
            >
              {room.name}
              {room.points.length < 2 ? " · waiting" : ""}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function fmt(value: number | null) {
  if (value == null) return "—";
  return `${value.toFixed(1)}°`;
}

function formatLocal(iso: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Build a Y-axis that keeps tick labels unique and readable. */
function buildTempAxis(rawMin: number, rawMax: number) {
  const dataSpan = Math.max(0.5, rawMax - rawMin);
  const step = dataSpan <= 3 ? 0.5 : dataSpan <= 8 ? 1 : 2;
  const pad = Math.max(step, dataSpan * 0.15);
  const min = Math.floor((rawMin - pad) / step) * step;
  const max = Math.ceil((rawMax + pad) / step) * step;
  const ticks: number[] = [];
  for (let t = max; t >= min - step / 1000; t -= step) {
    ticks.push(Math.round(t * 10) / 10);
  }
  // Prefer 5 guide lines; if denser, thin evenly.
  const thinned =
    ticks.length <= 6
      ? ticks
      : ticks.filter((_, index) => index % Math.ceil(ticks.length / 5) === 0);
  const formatTick = (temp: number) =>
    step < 1 || !Number.isInteger(temp) ? temp.toFixed(1) : String(temp);
  return { min, max, ticks: thinned, formatTick };
}
