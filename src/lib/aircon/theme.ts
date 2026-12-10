import { createElement, type ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  BedDouble,
  Briefcase,
  Droplets,
  Fan,
  Power,
  RefreshCw,
  Snowflake,
  Sun,
  WifiOff,
} from "lucide-react";
import type { AirconMode, AirconUnitStatus } from "@/lib/aircon/types";

export type ClimateVisualState =
  | "cooling"
  | "heating"
  | "dry"
  | "fan"
  | "auto"
  | "standby"
  | "offline"
  | "error";

export type ClimateTheme = {
  state: ClimateVisualState;
  label: string;
  cardBg: string;
  selectedBg: string;
  accent: string;
  accentCssVar: string;
  Icon: LucideIcon;
};

const MODE_THEME: Record<
  AirconMode,
  Omit<ClimateTheme, "state" | "label"> & {
    state: ClimateVisualState;
    label: string;
  }
> = {
  cool: {
    state: "cooling",
    label: "Cooling",
    cardBg: "bg-lavender-light",
    selectedBg: "bg-lavender",
    accent: "text-lavender-dark",
    accentCssVar: "var(--color-lavender-dark)",
    Icon: Snowflake,
  },
  heat: {
    state: "heating",
    label: "Heating",
    cardBg: "bg-peach",
    selectedBg: "bg-orange",
    accent: "text-orange",
    accentCssVar: "var(--color-orange)",
    Icon: Sun,
  },
  dry: {
    state: "dry",
    label: "Dry",
    cardBg: "bg-sky-light",
    selectedBg: "bg-sky",
    accent: "text-rain",
    accentCssVar: "var(--color-rain)",
    Icon: Droplets,
  },
  fan: {
    state: "fan",
    label: "Fan only",
    cardBg: "bg-mint-light",
    selectedBg: "bg-mint",
    accent: "text-mint-dark",
    accentCssVar: "var(--color-mint-dark)",
    Icon: Fan,
  },
  auto: {
    state: "auto",
    label: "Auto",
    cardBg: "bg-yellow-light",
    selectedBg: "bg-yellow",
    accent: "text-yellow-dark",
    accentCssVar: "var(--color-yellow-dark)",
    Icon: RefreshCw,
  },
};

export function getClimateTheme(
  unit: Pick<
    AirconUnitStatus,
    "online" | "power" | "mode" | "error" | "activity" | "selfCleanActive"
  >,
): ClimateTheme {
  if (!unit.online) {
    if (unit.error && !/offline|unreachable/i.test(unit.error)) {
      return {
        state: "error",
        label: "Error",
        cardBg: "bg-danger-light",
        selectedBg: "bg-danger",
        accent: "text-danger-dark",
        accentCssVar: "var(--color-danger-dark)",
        Icon: AlertTriangle,
      };
    }
    return {
      state: "offline",
      label: "Offline",
      cardBg: "bg-grey-100",
      selectedBg: "bg-grey-200",
      accent: "text-grey-600",
      accentCssVar: "var(--color-grey-600)",
      Icon: WifiOff,
    };
  }

  if (unit.selfCleanActive || unit.activity === "self_clean") {
    return {
      state: "standby",
      label: "Self clean",
      cardBg: "bg-warning",
      selectedBg: "bg-yellow",
      accent: "text-ink",
      accentCssVar: "var(--color-ink)",
      Icon: RefreshCw,
    };
  }

  if (!unit.power) {
    return {
      state: "standby",
      label: "Standby",
      cardBg: "bg-surface",
      selectedBg: "bg-surface-muted",
      accent: "text-muted",
      accentCssVar: "var(--color-muted)",
      Icon: Power,
    };
  }

  if (unit.activity === "defrosting") {
    return {
      ...MODE_THEME.heat,
      label: "Defrosting",
    };
  }

  if (unit.activity === "idle") {
    const base = MODE_THEME[unit.mode] ?? MODE_THEME.auto;
    return {
      ...base,
      label: `${base.label} · idle`,
    };
  }

  return MODE_THEME[unit.mode] ?? MODE_THEME.auto;
}

export function getModeTheme(mode: AirconMode) {
  return MODE_THEME[mode];
}

export function getRoomIcon(name: string): LucideIcon {
  const lower = name.toLowerCase();
  if (lower.includes("bed")) return BedDouble;
  if (lower.includes("office") || lower.includes("study")) return Briefcase;
  return Fan;
}

/** Static room glyph — avoids creating a component type during parent render. */
export function RoomIcon({
  name,
  className,
  strokeWidth = 2.5,
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}): ReactElement {
  const lower = name.toLowerCase();
  if (lower.includes("bed")) {
    return createElement(BedDouble, { className, strokeWidth });
  }
  if (lower.includes("office") || lower.includes("study")) {
    return createElement(Briefcase, { className, strokeWidth });
  }
  return createElement(Fan, { className, strokeWidth });
}

export function formatClimateTemp(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return Number.isInteger(value) ? `${value}°` : `${value.toFixed(1)}°`;
}

export function formatClimateTempPlain(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Readings older than this are shown as stale. */
export const STALE_AFTER_MS = 120_000;

export function isClimateStale(fetchedAt: number | null | undefined) {
  if (!fetchedAt) return true;
  return Date.now() - fetchedAt > STALE_AFTER_MS;
}

export function formatSyncTime(fetchedAt: number | null | undefined) {
  if (!fetchedAt) return "Never";
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(fetchedAt));
}
