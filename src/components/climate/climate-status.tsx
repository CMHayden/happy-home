import { getClimateTheme, isClimateStale } from "@/lib/aircon/theme";
import type { AirconUnitStatus } from "@/lib/aircon/types";

type ClimateStatusProps = {
  unit: AirconUnitStatus;
  className?: string;
};

export function ClimateStatus({ unit, className = "" }: ClimateStatusProps) {
  const theme = getClimateTheme(unit);
  const Icon = theme.Icon;
  const stale = unit.online && isClimateStale(unit.fetchedAt);

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-ink uppercase ${className}`}
    >
      <Icon className={`size-3.5 shrink-0 ${theme.accent}`} strokeWidth={2.5} />
      <span>
        {theme.label}
        {stale ? " · stale" : ""}
      </span>
    </span>
  );
}
