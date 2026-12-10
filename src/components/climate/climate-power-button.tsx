"use client";

import { Power } from "lucide-react";
import { pressable } from "@/components/ui/card-styles";
import { getClimateTheme } from "@/lib/aircon/theme";
import type { AirconUnitStatus } from "@/lib/aircon/types";

type ClimatePowerButtonProps = {
  unit: AirconUnitStatus;
  pending?: boolean;
  onToggle: (power: boolean) => void;
  size?: "sm" | "md";
};

export function ClimatePowerButton({
  unit,
  pending,
  onToggle,
  size = "md",
}: ClimatePowerButtonProps) {
  const theme = getClimateTheme(unit);
  const enabled = unit.online && !pending;

  return (
    <button
      type="button"
      disabled={!enabled}
      aria-label={unit.power ? `Turn off ${unit.name}` : `Turn on ${unit.name}`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle(!unit.power);
      }}
      className={`inline-flex items-center justify-center rounded-lg border-[3px] border-border font-extrabold tracking-wide text-ink uppercase disabled:bg-grey-100 disabled:text-muted disabled:opacity-70 ${pressable} ${
        size === "sm" ? "size-11" : "min-h-11 gap-2 px-3 py-2 text-xs"
      } ${unit.power ? theme.selectedBg : "bg-surface"}`}
    >
      <Power className={size === "sm" ? "size-5" : "size-4"} strokeWidth={2.5} />
      {size === "md" ? (unit.power ? "On" : "Off") : null}
    </button>
  );
}
