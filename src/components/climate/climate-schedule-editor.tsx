"use client";

import { useMemo, useState } from "react";
import {
  ChipButton,
  FieldLabel,
  FormError,
  QuickAddSheet,
} from "@/components/quick-add/quick-add-sheet";
import { ClimateFanSelector } from "@/components/climate/climate-fan-selector";
import { ClimateModeSelector } from "@/components/climate/climate-mode-selector";
import { pressable } from "@/components/ui/card-styles";
import type { ClimatePresetRecord } from "@/lib/aircon/preset-types";
import type { ClimatePresetRoomSetting } from "@/lib/aircon/preset-types";
import {
  crossesMidnight,
  formatDisplayTime,
  humanScheduleSummary,
  nextOccurrence,
  WEEKDAYS,
  WEEKENDS,
  EVERY_DAY,
} from "@/lib/aircon/schedule-logic";
import {
  DAY_LABELS,
  formatDaysSummary,
  type ClimateScheduleRecord,
} from "@/lib/aircon/schedule-types";
import type {
  AirconFanSpeed,
  AirconMode,
  AirconUnitStatus,
} from "@/lib/aircon/types";

type ClimateScheduleEditorProps = {
  open: boolean;
  onClose: () => void;
  units: AirconUnitStatus[];
  presets: ClimatePresetRecord[];
  initial?: ClimateScheduleRecord | null;
  pending?: boolean;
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
};

const fieldClass =
  "mt-1 w-full rounded-md border-[3px] border-ink bg-yellow-light px-4 py-3 text-base font-medium text-ink outline-none";

export function ClimateScheduleEditor({
  open,
  onClose,
  units,
  presets,
  initial,
  pending,
  onSave,
}: ClimateScheduleEditorProps) {
  const [error, setError] = useState<string>();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [days, setDays] = useState<number[]>(initial?.days ?? [...WEEKDAYS]);
  const [startTime, setStartTime] = useState(initial?.startTime ?? "21:30");
  const [endTime, setEndTime] = useState(initial?.endTime ?? "");
  const [actionType, setActionType] = useState<"preset" | "custom">(
    initial?.actionType ?? "preset",
  );
  const [presetId, setPresetId] = useState(
    initial?.presetId ?? presets[0]?.id ?? "",
  );
  const [rooms, setRooms] = useState<Record<string, ClimatePresetRoomSetting>>(
    () => {
      const map: Record<string, ClimatePresetRoomSetting> = {};
      for (const unit of units) {
        const existing = initial?.rooms?.find((room) => room.unitId === unit.id);
        map[unit.id] = existing ?? {
          unitId: unit.id,
          power: true,
          mode: "cool",
          targetTemp: 23,
          fan: "auto",
        };
      }
      return map;
    },
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initial?.rooms?.map((room) => room.unitId) ??
      (units[0] ? [units[0].id] : []),
  );

  const draft = useMemo(() => {
    return {
      id: initial?.id ?? 0,
      name: name.trim() || "Untitled",
      description,
      enabled,
      days,
      startTime,
      endTime: endTime || null,
      actionType,
      presetId: actionType === "preset" ? presetId : null,
      rooms:
        actionType === "custom"
          ? selectedIds.map((id) => rooms[id]).filter(Boolean)
          : null,
      disabledReason: null,
      createdAt: "",
      updatedAt: "",
    } satisfies ClimateScheduleRecord;
  }, [
    initial?.id,
    name,
    description,
    enabled,
    days,
    startTime,
    endTime,
    actionType,
    presetId,
    selectedIds,
    rooms,
  ]);

  const preset = presets.find((row) => row.id === presetId);
  const roomNames =
    actionType === "preset"
      ? (preset?.rooms
          .map((room) => units.find((unit) => unit.id === room.unitId)?.name)
          .filter(Boolean) as string[])
      : selectedIds
          .map((id) => units.find((unit) => unit.id === id)?.name)
          .filter(Boolean) as string[];

  const summary = humanScheduleSummary(draft, roomNames, preset?.name);
  const next = nextOccurrence(draft);
  const overnight =
    Boolean(endTime) && crossesMidnight(startTime, endTime || startTime);

  function toggleDay(day: number) {
    setDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day],
    );
  }

  function submit() {
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (days.length === 0) {
      setError("Select at least one day.");
      return;
    }
    if (actionType === "preset" && !presetId) {
      setError("Select a preset.");
      return;
    }
    if (actionType === "custom" && selectedIds.length === 0) {
      setError("Select at least one room.");
      return;
    }
    setError(undefined);
    onSave({
      id: initial?.id,
      name: name.trim(),
      description: description.trim(),
      enabled,
      days,
      startTime,
      endTime: endTime || null,
      actionType,
      presetId: actionType === "preset" ? presetId : null,
      rooms:
        actionType === "custom"
          ? selectedIds.map((id) => rooms[id]).filter(Boolean)
          : null,
    });
  }

  return (
    <QuickAddSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit schedule" : "New schedule"}
      theme="event"
    >
      <div className="flex flex-col gap-4">
        <div>
          <FieldLabel>Name</FieldLabel>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={fieldClass}
            placeholder="Bedroom bedtime cool"
          />
        </div>
        <div>
          <FieldLabel>Description</FieldLabel>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            className={`${fieldClass} resize-none`}
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          Enabled
        </label>

        <div>
          <FieldLabel>Days</FieldLabel>
          <div className="mt-2 flex flex-wrap gap-2">
            <ChipButton
              selected={days.length === 7}
              onClick={() => setDays([...EVERY_DAY])}
            >
              Every day
            </ChipButton>
            <ChipButton
              selected={
                days.length === 5 && WEEKDAYS.every((d) => days.includes(d))
              }
              onClick={() => setDays([...WEEKDAYS])}
            >
              Weekdays
            </ChipButton>
            <ChipButton
              selected={
                days.length === 2 && WEEKENDS.every((d) => days.includes(d))
              }
              onClick={() => setDays([...WEEKENDS])}
            >
              Weekends
            </ChipButton>
          </div>
          <div className="mt-2 flex gap-1">
            {DAY_LABELS.map((entry) => (
              <button
                key={entry.name}
                type="button"
                aria-label={entry.name}
                onClick={() => toggleDay(entry.day)}
                className={`flex size-10 items-center justify-center rounded-md border-2 border-border text-sm font-extrabold ${pressable} ${
                  days.includes(entry.day) ? "bg-yellow" : "bg-surface"
                }`}
              >
                {entry.short}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs font-semibold text-muted">
            {formatDaysSummary(days)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Start</FieldLabel>
            <input
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <FieldLabel>End (optional)</FieldLabel>
            <input
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              className={fieldClass}
            />
          </div>
        </div>
        {overnight ? (
          <p className="rounded-md border-2 border-border bg-lavender-light px-3 py-2 text-xs font-semibold text-ink">
            End time is next calendar day. The end action stays tied to this
            schedule’s start day — you do not need to select the following day.
          </p>
        ) : null}

        <div>
          <FieldLabel>Action</FieldLabel>
          <div className="mt-2 flex gap-2">
            <ChipButton
              selected={actionType === "preset"}
              onClick={() => setActionType("preset")}
            >
              Linked preset
            </ChipButton>
            <ChipButton
              selected={actionType === "custom"}
              onClick={() => setActionType("custom")}
            >
              Custom rooms
            </ChipButton>
          </div>
        </div>

        {actionType === "preset" ? (
          <div>
            <FieldLabel>Preset</FieldLabel>
            <select
              value={presetId}
              onChange={(event) => setPresetId(event.target.value)}
              className={fieldClass}
            >
              {presets.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs font-semibold text-muted">
              Future edits to this preset will affect future schedule runs.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {units.map((unit) => {
              const selected = selectedIds.includes(unit.id);
              const room = rooms[unit.id];
              return (
                <div
                  key={unit.id}
                  className={`rounded-lg border-2 border-border p-3 ${
                    selected ? "bg-mint-light" : "bg-surface"
                  }`}
                >
                  <label className="flex items-center gap-2 text-sm font-extrabold uppercase">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(event) =>
                        setSelectedIds((current) =>
                          event.target.checked
                            ? [...current, unit.id]
                            : current.filter((id) => id !== unit.id),
                        )
                      }
                    />
                    {unit.name}
                  </label>
                  {selected && room ? (
                    <div className="mt-3 flex flex-col gap-2">
                      <div className="flex gap-2">
                        <ChipButton
                          selected={room.power}
                          onClick={() =>
                            setRooms((current) => ({
                              ...current,
                              [unit.id]: { ...room, power: true },
                            }))
                          }
                        >
                          On
                        </ChipButton>
                        <ChipButton
                          selected={!room.power}
                          onClick={() =>
                            setRooms((current) => ({
                              ...current,
                              [unit.id]: { ...room, power: false },
                            }))
                          }
                        >
                          Off
                        </ChipButton>
                      </div>
                      {room.power ? (
                        <>
                          <ClimateModeSelector
                            value={(room.mode ?? "cool") as AirconMode}
                            onChange={(mode) =>
                              setRooms((current) => ({
                                ...current,
                                [unit.id]: { ...room, mode },
                              }))
                            }
                          />
                          <input
                            type="number"
                            min={16}
                            max={30}
                            step={0.5}
                            value={room.targetTemp ?? 23}
                            onChange={(event) =>
                              setRooms((current) => ({
                                ...current,
                                [unit.id]: {
                                  ...room,
                                  targetTemp: Number(event.target.value),
                                },
                              }))
                            }
                            className="h-11 rounded-md border-2 border-border bg-surface px-3 text-sm font-semibold"
                          />
                          <ClimateFanSelector
                            value={(room.fan ?? "auto") as AirconFanSpeed}
                            onChange={(fan) =>
                              setRooms((current) => ({
                                ...current,
                                [unit.id]: { ...room, fan },
                              }))
                            }
                          />
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        <div className="rounded-lg border-2 border-border bg-lavender-light p-3">
          <p className="text-xs font-extrabold tracking-wide text-muted uppercase">
            Summary
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">{summary}</p>
          {next ? (
            <p className="mt-2 text-xs font-semibold text-ink/70">
              Next: {formatDisplayTime(startTime)} ·{" "}
              {new Date(next.intendedAt).toLocaleString("en-AU", {
                timeZone: "Australia/Perth",
                weekday: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          ) : null}
        </div>

        <FormError message={error} />

        <button
          type="button"
          disabled={pending}
          onClick={submit}
          className={`min-h-12 rounded-lg border-[3px] border-ink bg-yellow px-4 text-sm font-extrabold tracking-wide uppercase disabled:opacity-60 ${pressable}`}
        >
          Save schedule
        </button>
      </div>
    </QuickAddSheet>
  );
}
