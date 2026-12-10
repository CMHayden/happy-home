"use client";

import { Timer } from "lucide-react";
import { useState } from "react";
import { metaLabel, pressable } from "@/components/ui/card-styles";
import {
  TIMER_PRESETS_MINUTES,
  formatExpiryLocal,
  formatMinutesLabel,
  formatRemaining,
  type ClimateTimerRecord,
} from "@/lib/aircon/timer-types";

type ClimateTimerProps = {
  active: ClimateTimerRecord | null;
  pending?: boolean;
  onSet: (minutes: number) => void;
  onCancel: () => void;
};

export function ClimateTimerControls({
  active,
  pending,
  onSet,
  onCancel,
}: ClimateTimerProps) {
  const [editing, setEditing] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("90");

  function choose(minutes: number) {
    if (active && !editing) {
      const ok = window.confirm(
        `Replace the current auto-off timer with ${formatMinutesLabel(minutes)}?`,
      );
      if (!ok) return;
    }
    setEditing(false);
    onSet(minutes);
  }

  const showPicker = !active || editing;

  return (
    <div className="rounded-lg border-2 border-border bg-yellow-light p-3">
      <div className="flex items-center gap-1.5">
        <Timer className="size-3.5 text-ink" strokeWidth={2.5} />
        <p className={metaLabel}>Auto-off</p>
      </div>

      {active && !editing ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">
            Turning off in {formatRemaining(active.expiresAt)} ·{" "}
            {formatExpiryLocal(active.expiresAt)}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => setEditing(true)}
              className={`rounded-md border-2 border-border bg-surface px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-ink uppercase disabled:opacity-60 ${pressable}`}
            >
              Edit
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={onCancel}
              className={`rounded-md border-2 border-border bg-surface px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-ink uppercase disabled:opacity-60 ${pressable}`}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {showPicker ? (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {TIMER_PRESETS_MINUTES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                disabled={pending}
                onClick={() => choose(minutes)}
                className={`min-h-11 rounded-md border-2 border-border bg-surface px-3 py-2 text-sm font-semibold text-ink disabled:opacity-60 ${pressable} hover:bg-yellow`}
              >
                {formatMinutesLabel(minutes)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-extrabold tracking-wide text-muted uppercase">
              Custom
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              value={customMinutes}
              onChange={(event) => setCustomMinutes(event.target.value)}
              className="h-11 w-20 rounded-md border-2 border-border bg-surface px-2 text-sm font-semibold text-ink"
            />
            <span className="text-xs font-semibold text-muted">min</span>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                const minutes = Number(customMinutes);
                if (!Number.isFinite(minutes) || minutes < 1) return;
                choose(Math.min(1440, Math.round(minutes)));
              }}
              className={`min-h-11 rounded-md border-2 border-border bg-yellow px-3 py-2 text-sm font-semibold text-ink disabled:opacity-60 ${pressable}`}
            >
              Set
            </button>
            {editing ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => setEditing(false)}
                className={`min-h-11 rounded-md border-2 border-border bg-surface px-3 py-2 text-sm font-semibold text-ink disabled:opacity-60 ${pressable}`}
              >
                Back
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ClimateTimerBadge({
  active,
}: {
  active: ClimateTimerRecord | null;
}) {
  if (!active) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-md border-2 border-border bg-yellow px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-wide text-ink uppercase">
      <Timer className="size-3" strokeWidth={2.5} />
      {formatRemaining(active.expiresAt)}
    </span>
  );
}
