"use client";

import { pressable } from "@/components/ui/card-styles";
import { AIRCON_FAN_SPEEDS, type AirconFanSpeed } from "@/lib/aircon/types";

type ClimateFanSelectorProps = {
  value: AirconFanSpeed;
  disabled?: boolean;
  onChange: (fan: AirconFanSpeed) => void;
};

export function ClimateFanSelector({
  value,
  disabled,
  onChange,
}: ClimateFanSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {AIRCON_FAN_SPEEDS.map((fan) => {
        const selected = value === fan;
        return (
          <button
            key={fan}
            type="button"
            disabled={disabled}
            onClick={() => onChange(fan)}
            className={`inline-flex min-h-11 items-center rounded-md border-2 border-border px-3 py-2 text-sm font-semibold capitalize text-ink disabled:bg-grey-100 disabled:text-muted ${pressable} ${
              selected ? "bg-yellow" : "bg-surface hover:bg-yellow-light"
            }`}
          >
            {fan}
          </button>
        );
      })}
    </div>
  );
}
