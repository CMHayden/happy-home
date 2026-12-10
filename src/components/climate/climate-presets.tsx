"use client";

import { ChevronDown, ChevronUp, MoreHorizontal, Pin, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { ClimatePresetEditor } from "@/components/climate/climate-preset-editor";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import { getPresetIcon } from "@/lib/aircon/preset-icons";
import {
  colorTokenToBg,
  summarizePresetRooms,
  type ClimatePresetRecord,
  type ClimatePresetRoomSetting,
  type PresetColorToken,
  type PresetIconName,
} from "@/lib/aircon/preset-types";
import type { AirconUnitStatus } from "@/lib/aircon/types";

type ClimatePresetsProps = {
  presets: ClimatePresetRecord[];
  units: AirconUnitStatus[];
  pending?: boolean;
  pendingId?: string | null;
  onApply: (presetId: string) => void;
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
  onDuplicate: (presetId: string) => void;
  onDelete: (presetId: string) => void;
  onPin: (presetId: string, pinned: boolean) => void;
  onReorderPins?: (orderedIds: string[]) => void;
  onRestoreDefaults: () => void;
};

export function ClimatePresets({
  presets,
  units,
  pending,
  pendingId,
  onApply,
  onSave,
  onDuplicate,
  onDelete,
  onPin,
  onReorderPins,
  onRestoreDefaults,
}: ClimatePresetsProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ClimatePresetRecord | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);

  const nameById = useMemo(
    () => new Map(units.map((unit) => [unit.id, unit.name])),
    [units],
  );
  const pinned = useMemo(
    () =>
      [...presets]
        .filter((preset) => preset.pinned)
        .sort((a, b) => a.pinOrder - b.pinOrder || a.name.localeCompare(b.name)),
    [presets],
  );

  function movePin(id: string, direction: -1 | 1) {
    if (!onReorderPins) return;
    const ids = pinned.map((preset) => preset.id);
    const index = ids.indexOf(id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) return;
    const swapped = [...ids];
    [swapped[index], swapped[next]] = [swapped[next], swapped[index]];
    onReorderPins(swapped);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={`bg-yellow-light p-4 ${chunkyCard}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={metaLabel}>Quick setup</p>
            <h2 className={`${sectionHeading} text-sm`}>Presets</h2>
            <p className="mt-1 text-sm font-semibold text-ink/70">
              Pin up to three for home quick actions. Custom presets are shared
              for the household.
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
            className={`inline-flex size-11 items-center justify-center rounded-lg border-[3px] border-border bg-surface ${pressable}`}
            aria-label="Create preset"
          >
            <Plus className="size-5" strokeWidth={2.5} />
          </button>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={onRestoreDefaults}
          className={`mt-3 text-xs font-extrabold tracking-wide text-ink/70 uppercase underline ${pressable}`}
        >
          Restore default presets
        </button>
      </section>

      {pinned.length > 0 && onReorderPins ? (
        <section className={`bg-lavender-light p-4 ${chunkyCard}`}>
          <p className={metaLabel}>Pinned order</p>
          <ul className="mt-2 flex flex-col gap-2">
            {pinned.map((preset, index) => (
              <li
                key={preset.id}
                className="flex items-center justify-between gap-2 rounded-md border-2 border-border bg-surface px-3 py-2"
              >
                <span className="text-sm font-extrabold tracking-wide uppercase">
                  {index + 1}. {preset.name}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${preset.name} up`}
                    disabled={pending || index === 0}
                    onClick={() => movePin(preset.id, -1)}
                    className={`inline-flex size-9 items-center justify-center rounded-md border-2 border-border bg-surface disabled:opacity-40 ${pressable}`}
                  >
                    <ChevronUp className="size-4" strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${preset.name} down`}
                    disabled={pending || index === pinned.length - 1}
                    onClick={() => movePin(preset.id, 1)}
                    className={`inline-flex size-9 items-center justify-center rounded-md border-2 border-border bg-surface disabled:opacity-40 ${pressable}`}
                  >
                    <ChevronDown className="size-4" strokeWidth={2.5} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul className="flex flex-col gap-3">
        {presets.map((preset) => {
          const Icon = getPresetIcon(preset.icon);
          const busy = pending && pendingId === preset.id;
          return (
            <li
              key={preset.id}
              className={`relative overflow-hidden ${chunkyCard} ${colorTokenToBg(preset.colorToken)}`}
            >
              <div className="flex items-start gap-3 p-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-border bg-surface">
                  <Icon className="size-5" strokeWidth={2.5} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm tracking-wide text-ink uppercase">
                      {preset.name}
                    </h3>
                    {preset.pinned ? (
                      <span className="inline-flex items-center gap-1 rounded-md border-2 border-border bg-yellow px-1.5 py-0.5 text-[0.6rem] font-extrabold uppercase">
                        <Pin className="size-3" strokeWidth={2.5} />
                        Pinned
                      </span>
                    ) : null}
                    {preset.kind === "default" ? (
                      <span className="text-[0.6rem] font-extrabold tracking-wide text-muted uppercase">
                        Default
                      </span>
                    ) : null}
                  </div>
                  {preset.description ? (
                    <p className="mt-1 text-xs font-semibold text-ink/70">
                      {preset.description}
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs font-semibold text-ink/80">
                    {summarizePresetRooms(preset.rooms, nameById)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onApply(preset.id)}
                    className={`rounded-md border-2 border-border bg-surface px-2.5 py-1.5 text-[0.65rem] font-extrabold tracking-wide uppercase disabled:opacity-60 ${pressable}`}
                  >
                    {busy ? "…" : "Apply"}
                  </button>
                  <button
                    type="button"
                    aria-label="Preset menu"
                    onClick={() =>
                      setMenuId((current) =>
                        current === preset.id ? null : preset.id,
                      )
                    }
                    className={`inline-flex size-9 items-center justify-center rounded-md border-2 border-border bg-surface ${pressable}`}
                  >
                    <MoreHorizontal className="size-4" strokeWidth={2.5} />
                  </button>
                </div>
              </div>

              {menuId === preset.id ? (
                <div className="border-t-[3px] border-border/20 bg-surface/80 px-3 py-2">
                  <div className="flex flex-wrap gap-2">
                    <MenuBtn
                      label="Edit"
                      onClick={() => {
                        setEditing(preset);
                        setEditorOpen(true);
                        setMenuId(null);
                      }}
                    />
                    <MenuBtn
                      label="Duplicate"
                      onClick={() => {
                        onDuplicate(preset.id);
                        setMenuId(null);
                      }}
                    />
                    <MenuBtn
                      label={preset.pinned ? "Unpin" : "Pin"}
                      onClick={() => {
                        onPin(preset.id, !preset.pinned);
                        setMenuId(null);
                      }}
                    />
                    {preset.kind === "custom" ? (
                      <MenuBtn
                        label="Delete"
                        onClick={() => {
                          if (window.confirm(`Delete “${preset.name}”?`)) {
                            onDelete(preset.id);
                          }
                          setMenuId(null);
                        }}
                      />
                    ) : null}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {editorOpen ? (
        <ClimatePresetEditor
          key={editing?.id ?? "new"}
          open={editorOpen}
          onClose={() => setEditorOpen(false)}
          units={units}
          initial={editing}
          pending={pending}
          onSave={(input, applyAfter) => {
            onSave(input, applyAfter);
            setEditorOpen(false);
          }}
        />
      ) : null}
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
