import type { AirconFanSpeed, AirconMode } from "@/lib/aircon/types";

export const PRESET_ICON_NAMES = [
  "Moon",
  "Sun",
  "Snowflake",
  "Leaf",
  "House",
  "Laptop",
  "BedDouble",
  "Zap",
  "Clock",
  "Power",
  "Wind",
  "Coffee",
] as const;

export type PresetIconName = (typeof PRESET_ICON_NAMES)[number];

export const PRESET_COLOR_TOKENS = [
  "lavender-light",
  "pink-light",
  "yellow-light",
  "mint-light",
  "sky-light",
  "peach",
  "surface",
] as const;

export type PresetColorToken = (typeof PRESET_COLOR_TOKENS)[number];

export type ClimatePresetRoomSetting = {
  unitId: string;
  power: boolean;
  mode?: AirconMode;
  targetTemp?: number;
  fan?: AirconFanSpeed;
  autoOffMinutes?: number | null;
  /** Optional verified advanced settings — omitted means leave device as-is. */
  windUd?: number;
  windLr?: number;
  entrust?: boolean;
};

export type ClimatePresetRecord = {
  id: string;
  kind: "default" | "custom";
  name: string;
  description: string;
  icon: PresetIconName;
  colorToken: PresetColorToken;
  rooms: ClimatePresetRoomSetting[];
  pinned: boolean;
  pinOrder: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

const COLOR_BG: Record<PresetColorToken, string> = {
  "lavender-light": "bg-lavender-light",
  "pink-light": "bg-pink-light",
  "yellow-light": "bg-yellow-light",
  "mint-light": "bg-mint-light",
  "sky-light": "bg-sky-light",
  peach: "bg-peach",
  surface: "bg-surface",
};

export function colorTokenToBg(token: PresetColorToken | string) {
  return COLOR_BG[token as PresetColorToken] ?? "bg-lavender-light";
}

export function summarizePresetRooms(
  rooms: ClimatePresetRoomSetting[],
  nameById: Map<string, string>,
) {
  if (rooms.length === 0) return "No rooms";
  return rooms
    .map((room) => {
      const name = nameById.get(room.unitId) ?? room.unitId;
      if (!room.power) return `${name} off`;
      const bits = [
        room.mode,
        room.targetTemp != null ? `${room.targetTemp}°` : null,
        room.fan,
        room.autoOffMinutes ? `${room.autoOffMinutes}m timer` : null,
      ].filter(Boolean);
      return `${name}: ${bits.join(" · ")}`;
    })
    .join("; ");
}
