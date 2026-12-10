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
import { getPresetIcon } from "@/lib/aircon/preset-icons";
import {
  colorTokenToBg,
  PRESET_COLOR_TOKENS,
  PRESET_ICON_NAMES,
  type ClimatePresetRecord,
  type ClimatePresetRoomSetting,
  type PresetColorToken,
  type PresetIconName,
} from "@/lib/aircon/preset-types";
import {
  TIMER_PRESETS_MINUTES,
  formatMinutesLabel,
} from "@/lib/aircon/timer-types";
import type {
  AirconFanSpeed,
  AirconMode,
  AirconUnitStatus,
} from "@/lib/aircon/types";
import { formatClimateTemp, getRoomIcon } from "@/lib/aircon/theme";

type ClimatePresetEditorProps = {
  open: boolean;
  onClose: () => void;
  units: AirconUnitStatus[];
  initial?: ClimatePresetRecord | null;
  pending?: boolean;
  onSave: (
    input: {
      id?: string;
      name: string;
      description?: string;
      icon: PresetIconName;
      colorToken: PresetColorToken;
      rooms: ClimatePresetRoomSetting[];
    },
    applyAfter: boolean,
  ) => void;
};

type Step = 1 | 2 | 3 | 4 | 5;

const fieldClass =
  "mt-1 w-full rounded-md border-[3px] border-ink bg-lavender-light px-4 py-3 text-base font-medium text-ink outline-none";

export function ClimatePresetEditor({
  open,
  onClose,
  units,
  initial,
  pending,
  onSave,
}: ClimatePresetEditorProps) {
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState<string>();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [icon, setIcon] = useState<PresetIconName>(initial?.icon ?? "Snowflake");
  const [colorToken, setColorToken] = useState<PresetColorToken>(
    initial?.colorToken ?? "lavender-light",
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initial?.rooms.map((room) => room.unitId) ?? units.map((unit) => unit.id),
  );
  const [sameSettings, setSameSettings] = useState(false);
  const [rooms, setRooms] = useState<Record<string, ClimatePresetRoomSetting>>(
    () => {
      const map: Record<string, ClimatePresetRoomSetting> = {};
      for (const unit of units) {
        const existing = initial?.rooms.find((room) => room.unitId === unit.id);
        map[unit.id] = existing ?? {
          unitId: unit.id,
          power: true,
          mode: "cool",
          targetTemp: 23,
          fan: "auto",
          autoOffMinutes: null,
        };
      }
      return map;
    },
  );

  const selectedRooms = useMemo(
    () => selectedIds.map((id) => rooms[id]).filter(Boolean),
    [selectedIds, rooms],
  );

  function updateRoom(unitId: string, patch: Partial<ClimatePresetRoomSetting>) {
    setRooms((current) => {
      const next = {
        ...current,
        [unitId]: { ...current[unitId], ...patch, unitId },
      };
      if (sameSettings) {
        for (const id of selectedIds) {
          next[id] = { ...next[unitId], unitId: id };
        }
      }
      return next;
    });
  }

  function validateStep() {
    if (step === 1 && !name.trim()) {
      setError("Name is required.");
      return false;
    }
    if (step === 2 && selectedIds.length === 0) {
      setError("Select at least one room.");
      return false;
    }
    setError(undefined);
    return true;
  }

  function next() {
    if (!validateStep()) return;
    setStep((current) => Math.min(5, current + 1) as Step);
  }

  function back() {
    setError(undefined);
    setStep((current) => Math.max(1, current - 1) as Step);
  }

  function submit(applyAfter: boolean) {
    if (!validateStep()) return;
    onSave(
      {
        id: initial?.id,
        name: name.trim(),
        description: description.trim(),
        icon,
        colorToken,
        rooms: selectedRooms,
      },
      applyAfter,
    );
  }

  return (
    <QuickAddSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit preset" : "New preset"}
      theme="chore"
    >
      <p className="mb-4 text-xs font-extrabold tracking-wide text-muted uppercase">
        Step {step} of 5
      </p>

      {step === 1 ? (
        <div className="flex flex-col gap-4">
          <div>
            <FieldLabel>Name</FieldLabel>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Evening comfort"
              className={fieldClass}
            />
          </div>
          <div>
            <FieldLabel>Description</FieldLabel>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional"
              rows={3}
              className={`${fieldClass} resize-none`}
            />
          </div>
          <div>
            <FieldLabel>Icon</FieldLabel>
            <div className="mt-2 grid grid-cols-6 gap-2">
              {PRESET_ICON_NAMES.map((entry) => {
                const Icon = getPresetIcon(entry);
                return (
                  <button
                    key={entry}
                    type="button"
                    aria-label={entry}
                    onClick={() => setIcon(entry)}
                    className={`flex size-11 items-center justify-center rounded-md border-2 border-border ${pressable} ${
                      icon === entry ? "bg-lavender" : "bg-surface"
                    }`}
                  >
                    <Icon className="size-4" strokeWidth={2.5} />
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <FieldLabel>Colour</FieldLabel>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESET_COLOR_TOKENS.map((token) => (
                <button
                  key={token}
                  type="button"
                  aria-label={token}
                  onClick={() => setColorToken(token)}
                  className={`size-11 rounded-md border-2 border-border ${colorTokenToBg(token)} ${pressable} ${
                    colorToken === token ? "ring-2 ring-ink" : ""
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-2">
          {units.map((unit) => {
            const selected = selectedIds.includes(unit.id);
            const RoomIcon = getRoomIcon(unit.name);
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() =>
                  setSelectedIds((current) =>
                    selected
                      ? current.filter((id) => id !== unit.id)
                      : [...current, unit.id],
                  )
                }
                className={`flex items-center gap-3 rounded-lg border-[3px] border-border p-3 text-left ${pressable} ${
                  selected ? "bg-mint-light" : "bg-surface"
                }`}
              >
                <span className="flex size-10 items-center justify-center rounded-md border-2 border-border bg-surface">
                  <RoomIcon className="size-4" strokeWidth={2.5} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold tracking-wide text-ink uppercase">
                    {unit.name}
                  </span>
                  <span className="block text-xs font-semibold text-muted">
                    {formatClimateTemp(unit.indoorTemp)} ·{" "}
                    {unit.power ? unit.mode : "off"}
                  </span>
                </span>
                <span className="text-xs font-extrabold uppercase">
                  {selected ? "Selected" : "Tap"}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {step === 3 ? (
        <div className="flex flex-col gap-4">
          <label className="flex items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={sameSettings}
              onChange={(event) => setSameSettings(event.target.checked)}
            />
            Use same settings for all rooms
          </label>
          {selectedIds.map((unitId) => {
            const unit = units.find((row) => row.id === unitId);
            const room = rooms[unitId];
            if (!unit || !room) return null;
            return (
              <div
                key={unitId}
                className="rounded-lg border-2 border-border bg-surface p-3"
              >
                <p className="text-sm font-extrabold tracking-wide text-ink uppercase">
                  {unit.name}
                </p>
                <div className="mt-2 flex gap-2">
                  <ChipButton
                    selected={room.power}
                    onClick={() => updateRoom(unitId, { power: true })}
                  >
                    On
                  </ChipButton>
                  <ChipButton
                    selected={!room.power}
                    onClick={() => updateRoom(unitId, { power: false })}
                  >
                    Off
                  </ChipButton>
                </div>
                {room.power ? (
                  <div className="mt-3 flex flex-col gap-3">
                    <ClimateModeSelector
                      value={(room.mode ?? "cool") as AirconMode}
                      onChange={(mode) => updateRoom(unitId, { mode })}
                    />
                    <label className="text-xs font-extrabold tracking-wide text-muted uppercase">
                      Target
                      <input
                        type="number"
                        min={16}
                        max={30}
                        step={0.5}
                        value={room.targetTemp ?? 23}
                        onChange={(event) =>
                          updateRoom(unitId, {
                            targetTemp: Number(event.target.value),
                          })
                        }
                        className="mt-1 h-11 w-full rounded-md border-2 border-border bg-surface px-3 text-sm font-semibold"
                      />
                    </label>
                    <ClimateFanSelector
                      value={(room.fan ?? "auto") as AirconFanSpeed}
                      onChange={(fan) => updateRoom(unitId, { fan })}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-ink/70">
            Optional auto-off for rooms that will be powered on.
          </p>
          {selectedRooms
            .filter((room) => room.power)
            .map((room) => {
              const unit = units.find((row) => row.id === room.unitId);
              return (
                <div
                  key={room.unitId}
                  className="rounded-lg border-2 border-border bg-yellow-light p-3"
                >
                  <p className="text-sm font-extrabold tracking-wide uppercase">
                    {unit?.name ?? room.unitId}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <ChipButton
                      selected={!room.autoOffMinutes}
                      onClick={() =>
                        updateRoom(room.unitId, { autoOffMinutes: null })
                      }
                    >
                      None
                    </ChipButton>
                    {TIMER_PRESETS_MINUTES.map((minutes) => (
                      <ChipButton
                        key={minutes}
                        selected={room.autoOffMinutes === minutes}
                        onClick={() =>
                          updateRoom(room.unitId, { autoOffMinutes: minutes })
                        }
                      >
                        {formatMinutesLabel(minutes)}
                      </ChipButton>
                    ))}
                  </div>
                </div>
              );
            })}
          {selectedRooms.every((room) => !room.power) ? (
            <p className="text-sm font-semibold text-muted">
              No powered-on rooms — timers not needed.
            </p>
          ) : null}
        </div>
      ) : null}

      {step === 5 ? (
        <div className={`rounded-lg border-2 border-border p-3 ${colorTokenToBg(colorToken)}`}>
          <p className="font-display text-lg tracking-wide text-ink uppercase">
            {name || "Untitled"}
          </p>
          {description ? (
            <p className="mt-1 text-sm font-semibold text-ink/70">{description}</p>
          ) : null}
          <ul className="mt-3 flex flex-col gap-1 text-sm font-semibold text-ink">
            {selectedRooms.map((room) => {
              const unit = units.find((row) => row.id === room.unitId);
              return (
                <li key={room.unitId}>
                  {unit?.name}:{" "}
                  {!room.power
                    ? "off"
                    : `${room.mode} ${room.targetTemp}° ${room.fan}${
                        room.autoOffMinutes
                          ? ` · ${formatMinutesLabel(room.autoOffMinutes)} timer`
                          : ""
                      }`}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <FormError message={error} />

      <div className="mt-5 flex flex-wrap gap-2">
        {step > 1 ? (
          <button
            type="button"
            onClick={back}
            className={`min-h-11 rounded-md border-2 border-border bg-surface px-4 text-sm font-semibold ${pressable}`}
          >
            Back
          </button>
        ) : null}
        {step < 5 ? (
          <button
            type="button"
            onClick={next}
            disabled={pending}
            className={`min-h-11 flex-1 rounded-md border-[3px] border-ink bg-lavender px-4 text-sm font-extrabold tracking-wide uppercase disabled:opacity-60 ${pressable}`}
          >
            Continue
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => submit(false)}
              className={`min-h-11 flex-1 rounded-md border-[3px] border-ink bg-lavender px-4 text-sm font-extrabold tracking-wide uppercase disabled:opacity-60 ${pressable}`}
            >
              Save
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => submit(true)}
              className={`min-h-11 flex-1 rounded-md border-[3px] border-ink bg-mint px-4 text-sm font-extrabold tracking-wide uppercase disabled:opacity-60 ${pressable}`}
            >
              Save & apply
            </button>
          </>
        )}
      </div>
    </QuickAddSheet>
  );
}
