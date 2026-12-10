import type { AirconFanSpeed, AirconMode } from "@/lib/aircon/types";

export type ClimatePresetDefinition = {
  id: string;
  name: string;
  /** Match unit names (lowercase includes), or "all" */
  rooms: "all" | string[];
  power: boolean;
  mode?: AirconMode;
  targetTemp?: number;
  fan?: AirconFanSpeed;
  description: string;
  /** Quick-action pastel */
  chipBg: string;
  pinToHome?: boolean;
  /** Suggested optional auto-off (minutes); user must opt in. */
  suggestedAutoOffMinutes?: number;
};

export const DEFAULT_CLIMATE_PRESETS: ClimatePresetDefinition[] = [
  {
    id: "bedtime",
    name: "Bedtime",
    rooms: ["bedroom"],
    power: true,
    mode: "cool",
    targetTemp: 22,
    fan: "quiet",
    description: "Cool the bedroom quietly for sleep",
    chipBg: "bg-lavender-light",
    pinToHome: true,
    suggestedAutoOffMinutes: 120,
  },
  {
    id: "working",
    name: "Working",
    rooms: ["office"],
    power: true,
    mode: "cool",
    targetTemp: 23,
    fan: "auto",
    description: "Office cool for focus",
    chipBg: "bg-mint-light",
    suggestedAutoOffMinutes: 240,
  },
  {
    id: "cool-house",
    name: "Cool house",
    rooms: "all",
    power: true,
    mode: "cool",
    targetTemp: 22,
    fan: "auto",
    description: "Cool every available unit",
    chipBg: "bg-sky-light",
    pinToHome: true,
  },
  {
    id: "rapid-cool",
    name: "Rapid cool",
    rooms: "all",
    power: true,
    mode: "cool",
    targetTemp: 22,
    fan: "high",
    description: "Cool with fan on high",
    chipBg: "bg-lavender-light",
    suggestedAutoOffMinutes: 30,
  },
  {
    id: "eco",
    name: "Eco",
    rooms: "all",
    power: true,
    mode: "cool",
    targetTemp: 25,
    fan: "auto",
    description: "Gentler setpoint to save energy",
    chipBg: "bg-mint-light",
  },
  {
    id: "away",
    name: "Away",
    rooms: "all",
    power: false,
    description: "Turn everything off when leaving",
    chipBg: "bg-surface-muted",
  },
  {
    id: "all-off",
    name: "All off",
    rooms: "all",
    power: false,
    description: "Power down all units",
    chipBg: "bg-yellow-light",
    pinToHome: true,
  },
];

export function getPresetById(id: string) {
  return DEFAULT_CLIMATE_PRESETS.find((preset) => preset.id === id) ?? null;
}

export function getHomeQuickPresets() {
  return DEFAULT_CLIMATE_PRESETS.filter((preset) => preset.pinToHome);
}

export function matchPresetRooms(
  preset: ClimatePresetDefinition,
  unitNames: { id: string; name: string }[],
) {
  if (preset.rooms === "all") return unitNames;
  const rooms = preset.rooms;
  return unitNames.filter((unit) =>
    rooms.some((room) => unit.name.toLowerCase().includes(room.toLowerCase())),
  );
}
