import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import {
  DEFAULT_CLIMATE_PRESETS,
  matchPresetRooms,
} from "@/lib/aircon/presets";
import {
  colorTokenToBg,
  PRESET_COLOR_TOKENS,
  PRESET_ICON_NAMES,
  type ClimatePresetRecord,
  type ClimatePresetRoomSetting,
  type PresetColorToken,
  type PresetIconName,
} from "@/lib/aircon/preset-types";
import { getAirconUnitConfigs } from "@/lib/aircon/config";
import { db } from "@/lib/db/client";
import { climatePresets, climateSchedules } from "@/lib/db/schema";

function nowIso() {
  return new Date().toISOString();
}

function parseRooms(json: string): ClimatePresetRoomSetting[] {
  try {
    const raw = JSON.parse(json) as ClimatePresetRoomSetting[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function mapRow(row: typeof climatePresets.$inferSelect): ClimatePresetRecord {
  const icon = PRESET_ICON_NAMES.includes(row.icon as PresetIconName)
    ? (row.icon as PresetIconName)
    : "Snowflake";
  const colorToken = PRESET_COLOR_TOKENS.includes(
    row.colorToken as PresetColorToken,
  )
    ? (row.colorToken as PresetColorToken)
    : "lavender-light";

  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    description: row.description,
    icon,
    colorToken,
    rooms: parseRooms(row.roomsJson),
    pinned: row.pinned === 1,
    pinOrder: row.pinOrder,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function defaultRoomsFromLegacy(
  preset: (typeof DEFAULT_CLIMATE_PRESETS)[number],
): ClimatePresetRoomSetting[] {
  const configs = getAirconUnitConfigs();
  const matched = matchPresetRooms(preset, configs);
  return matched.map((unit) => ({
    unitId: unit.id,
    power: preset.power,
    mode: preset.mode,
    targetTemp: preset.targetTemp,
    fan: preset.fan,
    autoOffMinutes: preset.suggestedAutoOffMinutes ?? null,
  }));
}

function legacyColorToken(chipBg: string): PresetColorToken {
  const token = chipBg.replace(/^bg-/, "") as PresetColorToken;
  return PRESET_COLOR_TOKENS.includes(token) ? token : "lavender-light";
}

function legacyIcon(id: string): PresetIconName {
  if (id === "bedtime") return "Moon";
  if (id === "working") return "Laptop";
  if (id === "cool-house") return "Snowflake";
  if (id === "rapid-cool") return "Zap";
  if (id === "eco") return "Leaf";
  if (id === "away" || id === "all-off") return "Power";
  return "Snowflake";
}

/** Seed factory defaults once; never duplicates on restart. */
export function ensureDefaultPresetsSeeded() {
  const existing = new Set(
    db.select({ id: climatePresets.id }).from(climatePresets).all().map((r) => r.id),
  );

  const now = nowIso();
  let pinOrder = 0;
  for (const [index, preset] of DEFAULT_CLIMATE_PRESETS.entries()) {
    if (existing.has(preset.id)) continue;
    db.insert(climatePresets)
      .values({
        id: preset.id,
        kind: "default",
        name: preset.name,
        description: preset.description,
        icon: legacyIcon(preset.id),
        colorToken: legacyColorToken(preset.chipBg),
        roomsJson: JSON.stringify(defaultRoomsFromLegacy(preset)),
        pinned: preset.pinToHome ? 1 : 0,
        pinOrder: preset.pinToHome ? pinOrder++ : 0,
        sortOrder: index,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
}

export function listClimatePresets(): ClimatePresetRecord[] {
  ensureDefaultPresetsSeeded();
  return db
    .select()
    .from(climatePresets)
    .orderBy(asc(climatePresets.sortOrder), asc(climatePresets.name))
    .all()
    .map(mapRow);
}

export function getClimatePreset(id: string): ClimatePresetRecord | null {
  ensureDefaultPresetsSeeded();
  const row = db
    .select()
    .from(climatePresets)
    .where(eq(climatePresets.id, id))
    .all()[0];
  return row ? mapRow(row) : null;
}

export function listPinnedPresets(limit = 3): ClimatePresetRecord[] {
  ensureDefaultPresetsSeeded();
  return db
    .select()
    .from(climatePresets)
    .where(eq(climatePresets.pinned, 1))
    .orderBy(asc(climatePresets.pinOrder), asc(climatePresets.name))
    .all()
    .map(mapRow)
    .slice(0, limit);
}

export type PresetWriteInput = {
  name: string;
  description?: string;
  icon: PresetIconName;
  colorToken: PresetColorToken;
  rooms: ClimatePresetRoomSetting[];
};

function validatePresetInput(input: PresetWriteInput) {
  const name = input.name.trim();
  if (!name) throw new Error("Preset name is required.");
  if (name.length > 60) throw new Error("Preset name is too long.");
  if (!PRESET_ICON_NAMES.includes(input.icon)) {
    throw new Error("Unknown preset icon.");
  }
  if (!PRESET_COLOR_TOKENS.includes(input.colorToken)) {
    throw new Error("Unknown preset colour.");
  }
  if (!Array.isArray(input.rooms) || input.rooms.length === 0) {
    throw new Error("Select at least one room.");
  }

  const configs = new Set(getAirconUnitConfigs().map((u) => u.id));
  for (const room of input.rooms) {
    if (!configs.has(room.unitId)) {
      throw new Error(`Unknown unit “${room.unitId}”.`);
    }
    if (typeof room.power !== "boolean") {
      throw new Error("Invalid power state.");
    }
    if (room.power) {
      if (room.targetTemp != null) {
        if (
          !Number.isFinite(room.targetTemp) ||
          room.targetTemp < 16 ||
          room.targetTemp > 30
        ) {
          throw new Error("Target temperature must be between 16 and 30°C.");
        }
      }
    }
  }

  return {
    name,
    description: (input.description ?? "").trim(),
    icon: input.icon,
    colorToken: input.colorToken,
    rooms: input.rooms,
  };
}

export function createClimatePreset(input: PresetWriteInput): ClimatePresetRecord {
  const valid = validatePresetInput(input);
  const now = nowIso();
  const id = `custom-${randomUUID()}`;
  const maxSort =
    db.select().from(climatePresets).all().reduce((max, row) => {
      return Math.max(max, row.sortOrder);
    }, 0) + 1;

  db.insert(climatePresets)
    .values({
      id,
      kind: "custom",
      name: valid.name,
      description: valid.description,
      icon: valid.icon,
      colorToken: valid.colorToken,
      roomsJson: JSON.stringify(valid.rooms),
      pinned: 0,
      pinOrder: 0,
      sortOrder: maxSort,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getClimatePreset(id)!;
}

export function updateClimatePreset(
  id: string,
  input: PresetWriteInput,
): ClimatePresetRecord {
  const existing = getClimatePreset(id);
  if (!existing) throw new Error("Preset not found.");
  const valid = validatePresetInput(input);
  const now = nowIso();
  db.update(climatePresets)
    .set({
      name: valid.name,
      description: valid.description,
      icon: valid.icon,
      colorToken: valid.colorToken,
      roomsJson: JSON.stringify(valid.rooms),
      updatedAt: now,
    })
    .where(eq(climatePresets.id, id))
    .run();
  return getClimatePreset(id)!;
}

export function duplicateClimatePreset(id: string): ClimatePresetRecord {
  const existing = getClimatePreset(id);
  if (!existing) throw new Error("Preset not found.");
  return createClimatePreset({
    name: `${existing.name} copy`,
    description: existing.description,
    icon: existing.icon,
    colorToken: existing.colorToken,
    rooms: existing.rooms,
  });
}

export function deleteClimatePreset(id: string) {
  const existing = getClimatePreset(id);
  if (!existing) throw new Error("Preset not found.");
  if (existing.kind === "default") {
    throw new Error("Default presets cannot be deleted. Duplicate or restore instead.");
  }

  db.delete(climatePresets).where(eq(climatePresets.id, id)).run();

  // Disable schedules linked to this preset
  db.update(climateSchedules)
    .set({
      enabled: 0,
      disabledReason: `Linked preset “${existing.name}” was deleted.`,
      updatedAt: nowIso(),
    })
    .where(eq(climateSchedules.presetId, id))
    .run();
}

export function setPresetPinned(id: string, pinned: boolean) {
  const existing = getClimatePreset(id);
  if (!existing) throw new Error("Preset not found.");

  if (!pinned) {
    db.update(climatePresets)
      .set({ pinned: 0, pinOrder: 0, updatedAt: nowIso() })
      .where(eq(climatePresets.id, id))
      .run();
    return getClimatePreset(id)!;
  }

  const pinnedCount = listPinnedPresets(100).length;
  if (!existing.pinned && pinnedCount >= 3) {
    throw new Error("You can pin up to 3 presets.");
  }

  const maxPin = listPinnedPresets(100).reduce(
    (max, row) => Math.max(max, row.pinOrder),
    -1,
  );

  db.update(climatePresets)
    .set({
      pinned: 1,
      pinOrder: existing.pinned ? existing.pinOrder : maxPin + 1,
      updatedAt: nowIso(),
    })
    .where(eq(climatePresets.id, id))
    .run();

  return getClimatePreset(id)!;
}

export function reorderPinnedPresets(orderedIds: string[]) {
  const pinned = listPinnedPresets(100);
  const allowed = new Set(pinned.map((p) => p.id));
  const filtered = orderedIds.filter((id) => allowed.has(id)).slice(0, 3);
  filtered.forEach((id, index) => {
    db.update(climatePresets)
      .set({ pinOrder: index, updatedAt: nowIso() })
      .where(and(eq(climatePresets.id, id), eq(climatePresets.pinned, 1)))
      .run();
  });
  return listPinnedPresets();
}

/** Restore factory settings for built-in presets without deleting customs. */
export function restoreDefaultPresets() {
  ensureDefaultPresetsSeeded();
  const now = nowIso();
  for (const [index, preset] of DEFAULT_CLIMATE_PRESETS.entries()) {
    const row = db
      .select()
      .from(climatePresets)
      .where(eq(climatePresets.id, preset.id))
      .all()[0];

    const values = {
      kind: "default" as const,
      name: preset.name,
      description: preset.description,
      icon: legacyIcon(preset.id),
      colorToken: legacyColorToken(preset.chipBg),
      roomsJson: JSON.stringify(defaultRoomsFromLegacy(preset)),
      sortOrder: index,
      updatedAt: now,
    };

    if (row) {
      db.update(climatePresets)
        .set({
          ...values,
          // Preserve user pin choices when restoring defaults
        })
        .where(eq(climatePresets.id, preset.id))
        .run();
    } else {
      db.insert(climatePresets)
        .values({
          id: preset.id,
          ...values,
          pinned: preset.pinToHome ? 1 : 0,
          pinOrder: 0,
          createdAt: now,
        })
        .run();
    }
  }

  // Ensure default pins if nothing pinned
  const pinned = listPinnedPresets(100);
  if (pinned.length === 0) {
    for (const preset of DEFAULT_CLIMATE_PRESETS.filter((p) => p.pinToHome)) {
      setPresetPinned(preset.id, true);
    }
  }

  return listClimatePresets();
}

export function presetToChipBg(preset: ClimatePresetRecord) {
  return colorTokenToBg(preset.colorToken);
}

export function getPresetUnitIds(preset: ClimatePresetRecord) {
  return preset.rooms.map((room) => room.unitId);
}
