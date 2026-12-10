"use client";

import { useMemo, useState } from "react";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import {
  buildCapabilities,
  CAPABILITY_NOTES,
  isSupported,
  type CapabilityState,
} from "@/lib/aircon/capabilities";
import { formatSyncTime } from "@/lib/aircon/theme";
import type { AirconUnitStatus } from "@/lib/aircon/types";

type ClimateDiagnosticsProps = {
  units: AirconUnitStatus[];
  workerHealth: {
    online: boolean;
    lastSeenAt: string | null;
    lastHistoryAt: string | null;
    lastTimerAt: string | null;
    lastScheduleAt?: string | null;
    lastAutomationAt?: string | null;
    detail: string | null;
    pendingSchedules?: number;
  };
};

export function ClimateDiagnostics({
  units,
  workerHealth,
}: ClimateDiagnosticsProps) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const offlineUnits = units.filter((unit) => !unit.online).length;

  return (
    <section className={`bg-surface ${chunkyCard}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <p className={metaLabel}>Support</p>
          <h2 className={`${sectionHeading} text-sm`}>Diagnostics</h2>
          {!open ? (
            <p className="mt-0.5 text-[0.65rem] font-semibold text-muted">
              Worker {workerHealth.online ? "online" : "offline"}
              {offlineUnits > 0 ? ` · ${offlineUnits} unit offline` : ""}
            </p>
          ) : null}
        </div>
        <span className={`text-xs font-extrabold uppercase ${pressable}`}>
          {open ? "Hide" : "Show"}
        </span>
      </button>

      {open ? (
        <div className="border-t-[3px] border-border/20 px-4 pb-4 pt-3">
          <div
            className={`rounded-md border-2 border-border px-3 py-2 text-sm font-semibold ${
              workerHealth.online ? "bg-mint-light" : "bg-warning"
            }`}
          >
            Worker {workerHealth.online ? "online" : "offline"}
            {workerHealth.lastSeenAt
              ? ` · seen ${formatSyncTime(Date.parse(workerHealth.lastSeenAt))}`
              : ""}
          </div>

          <ul className="mt-3 flex flex-col gap-2">
            {units.map((unit) => (
              <UnitDiagnostics
                key={unit.id}
                unit={unit}
                expanded={showAll}
              />
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className={`mt-3 w-full rounded-md border-2 border-border bg-surface-muted px-3 py-2 text-xs font-extrabold tracking-wide uppercase ${pressable}`}
          >
            {showAll ? "Hide details" : "View all details"}
          </button>

          {showAll ? (
            <div className="mt-3 rounded-md border-2 border-border bg-grey-100 px-3 py-2 text-[0.65rem] font-semibold text-muted">
              <p>
                Last history{" "}
                {workerHealth.lastHistoryAt
                  ? formatSyncTime(Date.parse(workerHealth.lastHistoryAt))
                  : "—"}
                {" · "}
                timers{" "}
                {workerHealth.lastTimerAt
                  ? formatSyncTime(Date.parse(workerHealth.lastTimerAt))
                  : "—"}
                {" · "}
                schedules{" "}
                {workerHealth.lastScheduleAt
                  ? formatSyncTime(Date.parse(workerHealth.lastScheduleAt))
                  : "—"}
                {" · "}
                automations{" "}
                {workerHealth.lastAutomationAt
                  ? formatSyncTime(Date.parse(workerHealth.lastAutomationAt))
                  : "—"}
              </p>
              {workerHealth.pendingSchedules ? (
                <p className="mt-1">
                  {workerHealth.pendingSchedules} pending schedule
                  {workerHealth.pendingSchedules === 1 ? "" : "s"}
                </p>
              ) : null}
              {workerHealth.detail ? (
                <p className="mt-1">{workerHealth.detail}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function UnitDiagnostics({
  unit,
  expanded,
}: {
  unit: AirconUnitStatus;
  expanded: boolean;
}) {
  const caps = useMemo(
    () =>
      buildCapabilities({
        modelNo: unit.modelNo ?? 0,
        modelNoRaw: unit.modelNoRaw ?? 0,
        seenHorizontalPosition: unit.windLr > 0,
      }),
    [unit.modelNo, unit.modelNoRaw, unit.windLr],
  );

  const supported = entriesOf(caps).filter(([, state]) => isSupported(state));
  const unknown = entriesOf(caps).filter(([, state]) => state === "unknown");
  const unsupported = entriesOf(caps).filter(
    ([, state]) => state === "unsupported",
  );

  return (
    <li className="rounded-lg border-2 border-border bg-surface-muted px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-sm tracking-wide uppercase">
            {unit.name}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-muted">
            {unit.online ? "Online" : "Offline"}
            {" · "}
            {unit.power ? unit.mode : "off"}
            {unit.activity ? ` · ${unit.activity}` : ""}
            {" · "}
            synced {formatSyncTime(unit.fetchedAt)}
          </p>
        </div>
        <span
          className={`shrink-0 rounded border-2 border-border px-1.5 py-0.5 text-[0.6rem] font-extrabold uppercase ${
            unit.online ? "bg-mint-light" : "bg-danger-light"
          }`}
        >
          {unit.online ? "OK" : "Down"}
        </span>
      </div>

      {expanded ? (
        <div className="mt-2 border-t-2 border-border/20 pt-2">
          <p className="text-xs font-semibold text-ink/80">
            Model class {unit.modelNo ?? "—"} (raw {unit.modelNoRaw ?? "—"})
            {unit.lastErrorAt
              ? ` · last fail ${formatSyncTime(unit.lastErrorAt)}`
              : ""}
            {unit.energyKwh != null
              ? ` · ${unit.energyKwh.toFixed(2)} kWh session`
              : ""}
          </p>
          <CapabilityList
            title="Supported"
            items={supported}
            tone="bg-mint-light"
          />
          <CapabilityList
            title="Unknown"
            items={unknown}
            tone="bg-yellow-light"
          />
          <CapabilityList
            title="Unsupported"
            items={unsupported}
            tone="bg-grey-100"
          />
          {unknown.length > 0 || unsupported.length > 0 ? (
            <p className="mt-2 text-[0.65rem] font-semibold text-muted">
              {CAPABILITY_NOTES.silentMode.slice(0, 120)}…
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function entriesOf(caps: ReturnType<typeof buildCapabilities>) {
  return (
    Object.entries(caps) as [
      string,
      CapabilityState | number | { min: number },
    ][]
  ).filter(
    (entry): entry is [string, CapabilityState] => typeof entry[1] === "string",
  );
}

function CapabilityList({
  title,
  items,
  tone,
}: {
  title: string;
  items: [string, CapabilityState][];
  tone: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className={`mt-2 rounded-md border-2 border-border px-2 py-1.5 ${tone}`}>
      <p className="text-[0.65rem] font-extrabold tracking-wide uppercase">
        {title}
      </p>
      <p className="text-xs font-semibold text-ink/80">
        {items.map(([key]) => key).join(", ")}
      </p>
    </div>
  );
}
