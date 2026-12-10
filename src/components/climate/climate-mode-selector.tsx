"use client";

import { pressable } from "@/components/ui/card-styles";
import { getModeTheme } from "@/lib/aircon/theme";
import { AIRCON_MODES, type AirconMode } from "@/lib/aircon/types";

type ClimateModeSelectorProps = {
  value: AirconMode;
  disabled?: boolean;
  onChange: (mode: AirconMode) => void;
};

export function ClimateModeSelector({
  value,
  disabled,
  onChange,
}: ClimateModeSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {AIRCON_MODES.map((mode) => {
        const theme = getModeTheme(mode);
        const Icon = theme.Icon;
        const selected = value === mode;
        return (
          <button
            key={mode}
            type="button"
            disabled={disabled}
            onClick={() => onChange(mode)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-md border-2 border-border px-3 py-2 text-sm font-semibold capitalize text-ink disabled:bg-grey-100 disabled:text-muted ${pressable} ${
              selected ? theme.selectedBg : "bg-surface hover:bg-surface-muted"
            }`}
          >
            <Icon className="size-4" strokeWidth={2.5} />
            {mode}
          </button>
        );
      })}
    </div>
  );
}
