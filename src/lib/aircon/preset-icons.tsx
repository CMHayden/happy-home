import type { LucideIcon } from "lucide-react";
import {
  BedDouble,
  Clock,
  Coffee,
  House,
  Laptop,
  Leaf,
  Moon,
  Power,
  Snowflake,
  Sun,
  Wind,
  Zap,
} from "lucide-react";
import type { PresetIconName } from "@/lib/aircon/preset-types";

export const PRESET_ICON_MAP: Record<PresetIconName, LucideIcon> = {
  Moon,
  Sun,
  Snowflake,
  Leaf,
  House,
  Laptop,
  BedDouble,
  Zap,
  Clock,
  Power,
  Wind,
  Coffee,
};

export function getPresetIcon(name: string): LucideIcon {
  return PRESET_ICON_MAP[name as PresetIconName] ?? Snowflake;
}
