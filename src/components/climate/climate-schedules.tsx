"use client";

import { MoreHorizontal, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { ClimateScheduleEditor } from "@/components/climate/climate-schedule-editor";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { ClimatePresetRecord } from "@/lib/aircon/preset-types";
import type { ClimatePresetRoomSetting } from "@/lib/aircon/preset-types";
import {
  formatDisplayTime,
  perthParts,
} from "@/lib/aircon/schedule-logic";
import {
  formatDaysSummary,
  type ClimateScheduleExecution,
  type ClimateScheduleRecord,
} from "@/lib/aircon/schedule-types";
import type { AirconUnitStatus } from "@/lib/aircon/types";

export type ScheduleDashboardView = {
  schedules: {
    schedule: ClimateScheduleRecord;
    next: { intendedAt: string; actionKind: string } | null;
    last: ClimateScheduleExecution | null;
    summary: string;
    roomNames: string[];
    presetName: string | null;
  }[];
  next: {
    intendedAt: string;
    actionKind: string;
    schedule: ClimateScheduleRecord;
    occurrenceKey: string;
  } | null;
  recent: ClimateScheduleExecution[];
  conflicts: { a: number; b: number; unitId: string; summary: string }[];
};

type ClimateSchedulesProps = {
  dashboard: ScheduleDashboardView;
  units: AirconUnitStatus[];
  presets: ClimatePresetRecord[];
  pending?: boolean;
  pendingId?: string | null;
  workerOnline: boolean;
  onSave: (input: {
    id?: number;
    name: string;
    description?: string;
    enabled?: boolean;
    days: number[];
    startTime: string;
    endTime?: string | null;
    actionType: "preset" | "custom";
    presetId?: string | null;
    rooms?: ClimatePresetRoomSetting[] | null;
  }) => void;
  onDuplicate: (id: number) => void;
  onDelete: (id: number) => void;
  onToggle: (id: number, enabled: boolean) => void;
  onRunNow: (id: number) => void;
};

export function ClimateSchedulesPanel({
  dashboard,
  units,
  presets,
  pending,
  pendingId,
  workerOnline,
  onSave,
  onDuplicate,
  onDelete,
  onToggle,
  onRunNow,
}: ClimateSchedulesProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ClimateScheduleRecord | null>(null);
  const [menuId, setMenuId] = useState<number | null>(null);
  const [showTimeline, setShowTimeline] = useState(false);

  const scheduleById = useMemo(() => {
    const map = new Map<number, (typeof dashboard.schedules)[number]>();
    for (const row of dashboard.schedules) map.set(row.schedule.id, row);
    return map;
  }, [dashboard.schedules]);

  const nextMeta = dashboard.next
    ? scheduleById.get(dashboard.next.schedule.id)
    : null;

  return (
    <div className="flex flex-col gap-4">
      {!workerOnline ? (
        <p className={`bg-warning px-4 py-3 text-sm font-semibold text-ink ${chunkyCard}`}>
          Climate background service is offline. Schedules and timers may not
          run until the worker is back.
        </p>
      ) : null}

      {dashboard.conflicts.length > 0 ? (
        <section className={`bg-yellow-light p-4 ${chunkyCard}`}>
          <p className={metaLabel}>Overlap warnings</p>
          <ul className="mt-2 flex flex-col gap-1 text-sm font-semibold text-ink">
            {dashboard.conflicts.slice(0, 4).map((conflict) => (
              <li key={`${conflict.a}-${conflict.b}-${conflict.unitId}`}>
                {conflict.summary}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={`bg-lavender-light p-4 ${chunkyCard}`}>
        <p className={metaLabel}>Next up</p>
        {dashboard.next && nextMeta ? (
          <>
            <h2 className={`${sectionHeading} mt-1 text-base`}>
              {dashboard.next.schedule.name}
            </h2>
            <p className="mt-1 text-sm font-semibold text-ink/80">
              {formatWhen(dashboard.next.intendedAt)} ·{" "}
              {dashboard.next.actionKind === "end" ? "Turn off" : "Start"} ·{" "}
              {nextMeta.roomNames.join(", ") || "rooms"}
            </p>
            <p className="mt-2 text-xs font-semibold text-ink/70">
              {nextMeta.summary}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm font-semibold text-ink/70">
            No upcoming scheduled actions.
          </p>
        )}
      </section>

      <div className="flex items-center justify-between gap-3">
        <h2 className={`${sectionHeading} text-sm`}>Active schedules</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowTimeline((value) => !value)}
            className={`rounded-md border-2 border-border bg-surface px-2.5 py-1.5 text-[0.65rem] font-extrabold uppercase ${pressable}`}
          >
            {showTimeline ? "List" : "Week"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
            className={`inline-flex size-10 items-center justify-center rounded-lg border-[3px] border-border bg-surface ${pressable}`}
            aria-label="Create schedule"
          >
            <Plus className="size-5" strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {showTimeline ? (
        <WeeklyAgenda
          schedules={dashboard.schedules.map((row) => row.schedule)}
          onEdit={(schedule) => {
            setEditing(schedule);
            setEditorOpen(true);
          }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {dashboard.schedules.map((row) => {
            const busy = pending && pendingId === String(row.schedule.id);
            return (
              <li key={row.schedule.id} className={`bg-surface ${chunkyCard}`}>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm tracking-wide uppercase">
                          {row.schedule.name}
                        </h3>
                        <span
                          className={`rounded-md border-2 border-border px-1.5 py-0.5 text-[0.6rem] font-extrabold uppercase ${
                            row.schedule.enabled
                              ? "bg-success"
                              : "bg-grey-200"
                          }`}
                        >
                          {row.schedule.enabled ? "On" : "Off"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-muted">
                        {formatDaysSummary(row.schedule.days)} ·{" "}
                        {formatDisplayTime(row.schedule.startTime)}
                        {row.schedule.endTime
                          ? ` → ${formatDisplayTime(row.schedule.endTime)}`
                          : ""}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-ink/80">
                        {row.summary}
                      </p>
                      {row.next ? (
                        <p className="mt-2 rounded-md border-2 border-border bg-yellow-light px-2 py-1 text-xs font-semibold">
                          Next {formatWhen(row.next.intendedAt)}
                        </p>
                      ) : null}
                      {row.last ? (
                        <p
                          className={`mt-2 rounded-md border-2 border-border px-2 py-1 text-xs font-semibold ${
                            row.last.status === "failed"
                              ? "bg-danger-light"
                              : row.last.resultsJson?.includes("Skipped")
                                ? "bg-yellow-light"
                                : "bg-surface"
                          }`}
                        >
                          Last {describeExecution(row.last)}
                        </p>
                      ) : null}
                      {row.schedule.disabledReason ? (
                        <p className="mt-2 text-xs font-semibold text-danger-dark">
                          {row.schedule.disabledReason}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          onToggle(row.schedule.id, !row.schedule.enabled)
                        }
                        className={`rounded-md border-2 border-border bg-surface px-2.5 py-1.5 text-[0.65rem] font-extrabold uppercase ${pressable}`}
                      >
                        {row.schedule.enabled ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        aria-label="Schedule menu"
                        onClick={() =>
                          setMenuId((current) =>
                            current === row.schedule.id ? null : row.schedule.id,
                          )
                        }
                        className={`inline-flex size-9 items-center justify-center rounded-md border-2 border-border bg-surface ${pressable}`}
                      >
                        <MoreHorizontal className="size-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                  {menuId === row.schedule.id ? (
                    <div className="mt-3 flex flex-wrap gap-2 border-t-2 border-border/20 pt-3">
                      <MenuBtn
                        label="Edit"
                        onClick={() => {
                          setEditing(row.schedule);
                          setEditorOpen(true);
                          setMenuId(null);
                        }}
                      />
                      <MenuBtn
                        label={busy ? "…" : "Run now"}
                        onClick={() => {
                          onRunNow(row.schedule.id);
                          setMenuId(null);
                        }}
                      />
                      <MenuBtn
                        label="Duplicate"
                        onClick={() => {
                          onDuplicate(row.schedule.id);
                          setMenuId(null);
                        }}
                      />
                      <MenuBtn
                        label="Delete"
                        onClick={() => {
                          if (
                            window.confirm(`Delete “${row.schedule.name}”?`)
                          ) {
                            onDelete(row.schedule.id);
                          }
                          setMenuId(null);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className={`bg-surface p-4 ${chunkyCard}`}>
        <p className={metaLabel}>Recent activity</p>
        {dashboard.recent.length === 0 ? (
          <p className="mt-2 text-sm font-semibold text-muted">
            No schedule runs yet.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {dashboard.recent.slice(0, 12).map((row) => {
              const meta = scheduleById.get(row.scheduleId);
              return (
                <li
                  key={row.id}
                  className={`rounded-md border-2 border-border px-3 py-2 text-sm font-semibold ${
                    row.status === "failed"
                      ? "bg-danger-light"
                      : row.status === "skipped"
                        ? "bg-grey-100"
                        : "bg-mint-light"
                  }`}
                >
                  {formatWhen(row.intendedAt)} —{" "}
                  {meta?.schedule.name ?? `Schedule #${row.scheduleId}`}{" "}
                  {row.actionKind} · {describeExecution(row)}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editorOpen ? (
        <ClimateScheduleEditor
          key={editing?.id ?? "new"}
          open={editorOpen}
          onClose={() => setEditorOpen(false)}
          units={units}
          presets={presets}
          initial={editing}
          pending={pending}
          onSave={(input) => {
            onSave(input);
            setEditorOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function WeeklyAgenda({
  schedules,
  onEdit,
}: {
  schedules: ClimateScheduleRecord[];
  onEdit: (schedule: ClimateScheduleRecord) => void;
}) {
  const today = perthParts().weekday;
  const days = [1, 2, 3, 4, 5, 6, 0];
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="flex flex-col gap-3">
      {days.map((day, index) => {
        const items = schedules.filter(
          (schedule) => schedule.enabled && schedule.days.includes(day),
        );
        return (
          <section
            key={day}
            className={`bg-surface p-3 ${chunkyCard} ${
              day === today ? "bg-lavender-light" : ""
            }`}
          >
            <p className="text-xs font-extrabold tracking-wide uppercase">
              {labels[index]}
            </p>
            {items.length === 0 ? (
              <p className="mt-1 text-xs font-semibold text-muted">Nothing scheduled</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {items.map((schedule) => (
                  <li key={`${day}-${schedule.id}`}>
                    <button
                      type="button"
                      onClick={() => onEdit(schedule)}
                      className={`w-full rounded-md border-2 border-border px-3 py-2 text-left text-sm font-semibold ${pressable} ${
                        schedule.actionType === "preset"
                          ? "bg-lavender-light"
                          : "bg-mint-light"
                      }`}
                    >
                      {formatDisplayTime(schedule.startTime)}
                      {schedule.endTime
                        ? `–${formatDisplayTime(schedule.endTime)}`
                        : ""}{" "}
                      · {schedule.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function MenuBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border-2 border-border bg-surface px-2.5 py-1.5 text-[0.65rem] font-extrabold tracking-wide uppercase ${pressable}`}
    >
      {label}
    </button>
  );
}

function describeExecution(row: ClimateScheduleExecution) {
  if (row.lastError) return `${row.status}: ${row.lastError}`;
  if (row.skipReason) return `${row.status}: ${row.skipReason}`;
  if (row.resultsJson?.includes("Skipped")) {
    try {
      const results = JSON.parse(row.resultsJson) as {
        error?: string;
      }[];
      const skip = results.find((r) => r.error?.startsWith("Skipped"))?.error;
      if (skip) return skip.replace(/^Skipped:\s*/i, "skipped — ");
    } catch {
      // fall through
    }
  }
  return row.status;
}

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}
