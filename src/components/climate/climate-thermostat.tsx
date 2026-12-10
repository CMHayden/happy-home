"use client";

import { Minus, Plus } from "lucide-react";
import { pressable } from "@/components/ui/card-styles";
import {
  formatClimateTempPlain,
  getClimateTheme,
} from "@/lib/aircon/theme";
import type { AirconUnitStatus } from "@/lib/aircon/types";

const MIN_TEMP = 16;
const MAX_TEMP = 30;

type ClimateThermostatProps = {
  unit: AirconUnitStatus;
  disabled?: boolean;
  onChange: (temp: number) => void;
};

export function ClimateThermostat({
  unit,
  disabled,
  onChange,
}: ClimateThermostatProps) {
  const theme = getClimateTheme(unit);
  const tempSupported = unit.mode !== "fan";
  const controlsDisabled = disabled || !unit.online || !tempSupported;
  const progress =
    ((unit.targetTemp - MIN_TEMP) / (MAX_TEMP - MIN_TEMP)) * 100;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.min(100, Math.max(0, progress)) / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative size-44">
        <svg viewBox="0 0 140 140" className="size-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--color-grey-200)"
            strokeWidth="10"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={
              unit.power && unit.online
                ? theme.accentCssVar
                : "var(--color-grey-400)"
            }
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center rotate-0">
          <p className="text-[0.65rem] font-extrabold tracking-wide text-muted uppercase">
            Target
          </p>
          <p className="font-display text-4xl leading-none tracking-wide text-ink">
            {formatClimateTempPlain(unit.targetTemp)}°
          </p>
          <p className="mt-1 text-xs font-semibold text-ink/70">
            Now {formatClimateTempPlain(unit.indoorTemp)}°
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={controlsDisabled || unit.targetTemp <= MIN_TEMP}
          aria-label="Decrease temperature"
          onClick={() => onChange(unit.targetTemp - 1)}
          className={`flex size-12 items-center justify-center rounded-lg border-[3px] border-border bg-surface text-ink disabled:bg-grey-100 disabled:text-muted ${pressable}`}
        >
          <Minus className="size-5" strokeWidth={2.75} />
        </button>
        <button
          type="button"
          disabled={controlsDisabled || unit.targetTemp >= MAX_TEMP}
          aria-label="Increase temperature"
          onClick={() => onChange(unit.targetTemp + 1)}
          className={`flex size-12 items-center justify-center rounded-lg border-[3px] border-border bg-surface text-ink disabled:bg-grey-100 disabled:text-muted ${pressable}`}
        >
          <Plus className="size-5" strokeWidth={2.75} />
        </button>
      </div>

      {!tempSupported ? (
        <p className="text-xs font-semibold text-muted">
          Target temp unavailable in fan mode
        </p>
      ) : null}

      <p className="text-xs font-semibold text-muted">
        Outside {formatClimateTempPlain(unit.outdoorTemp)}°
      </p>
    </div>
  );
}
