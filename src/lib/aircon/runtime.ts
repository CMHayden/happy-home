import {
  getAirconOperatorId,
  getAirconTimezone,
  getAirconUnitConfigs,
} from "@/lib/aircon/config";
import {
  AIRFLOW_AUTO,
  DeviceStatus,
  labelToMode,
  modeToLabel,
} from "@/lib/aircon/device-status";
import type {
  AirconFanSpeed,
  AirconMode,
  AirconUnitConfig,
  AirconUnitStatus,
} from "@/lib/aircon/types";
import { AIRCON_FAN_SPEEDS } from "@/lib/aircon/types";
import {
  DeviceConnectionError,
  NotRegisteredError,
  WfRacClient,
  WriteRefusedError,
} from "@/lib/aircon/wfrac-client";

const CACHE_TTL_MS = 20_000;
/** Keep last-known online state through short LAN blips instead of flashing Offline. */
const TRANSIENT_OFFLINE_GRACE_MS = 5 * 60 * 1000;

/** WF-RAC airflow: 0 auto, 1 quiet … 4 high */
const FAN_TO_AIRFLOW: Record<AirconFanSpeed, number> = {
  auto: AIRFLOW_AUTO,
  quiet: 1,
  low: 2,
  medium: 3,
  high: 4,
};

type CacheEntry = {
  expiresAt: number;
  status: AirconUnitStatus;
};

const statusCache = new Map<string, CacheEntry>();
const clients = new Map<string, WfRacClient>();

function airflowToFan(airFlow: number): AirconFanSpeed {
  if (airFlow <= 0) return "auto";
  return AIRCON_FAN_SPEEDS[Math.min(4, Math.max(1, airFlow))] ?? "auto";
}

function deriveActivity(
  device: DeviceStatus,
  online: boolean,
): AirconUnitStatus["activity"] {
  if (!online) return "offline";
  if (device.isSelfCleanOperation) return "self_clean";
  if (!device.operation) return "off";
  if (device.defrosting) return "defrosting";
  const mode = modeToLabel(device.operationMode);
  if (!device.compressorDemand) {
    if (mode === "fan") return "fan";
    if (mode === "dry") return "drying";
    return "idle";
  }
  if (mode === "cool") return "cooling";
  if (mode === "heat") return "heating";
  if (mode === "dry") return "drying";
  if (mode === "fan") return "fan";
  return "unknown";
}

function offlineStatus(
  config: AirconUnitConfig,
  error: string,
  previous?: AirconUnitStatus | null,
): AirconUnitStatus {
  return {
    id: config.id,
    name: config.name,
    host: config.host,
    online: false,
    power: previous?.power ?? false,
    mode: previous?.mode ?? "auto",
    fan: previous?.fan ?? "auto",
    targetTemp: previous?.targetTemp ?? 24,
    indoorTemp: previous?.indoorTemp ?? null,
    outdoorTemp: previous?.outdoorTemp ?? null,
    energyKwh: previous?.energyKwh ?? null,
    error,
    fetchedAt: previous?.fetchedAt ?? null,
    lastErrorAt: Date.now(),
    windUd: previous?.windUd ?? 0,
    windLr: previous?.windLr ?? 0,
    entrust: previous?.entrust ?? false,
    compressorDemand: previous?.compressorDemand ?? null,
    defrosting: previous?.defrosting ?? null,
    selfCleanActive: previous?.selfCleanActive ?? null,
    modelNo: previous?.modelNo ?? null,
    modelNoRaw: previous?.modelNoRaw ?? null,
    activity: "offline",
  };
}

function toUnitStatus(
  config: AirconUnitConfig,
  device: DeviceStatus,
): AirconUnitStatus {
  return {
    id: config.id,
    name: config.name,
    host: config.host,
    online: true,
    power: device.operation,
    mode: modeToLabel(device.operationMode),
    fan: airflowToFan(device.airFlow),
    targetTemp: device.presetTemp,
    indoorTemp: device.indoorTemp,
    outdoorTemp: device.outdoorTemp,
    energyKwh: device.electric,
    error: device.errorCode === "00" ? null : device.errorCode,
    fetchedAt: Date.now(),
    lastErrorAt: null,
    windUd: device.windDirectionUD,
    windLr: device.windDirectionLR,
    entrust: device.entrust,
    compressorDemand: device.compressorDemand,
    defrosting: device.defrosting,
    selfCleanActive: device.isSelfCleanOperation,
    modelNo: device.modelNo,
    modelNoRaw: device.modelNoRaw,
    activity: deriveActivity(device, true),
  };
}

function getClient(config: AirconUnitConfig) {
  const existing = clients.get(config.id);
  if (existing) return existing;

  const operatorId = getAirconOperatorId();
  const client = new WfRacClient({
    host: config.host,
    port: config.port,
    operatorId,
    deviceId: operatorId,
    timezone: getAirconTimezone(),
  });
  clients.set(config.id, client);
  return client;
}

function getConfigById(id: string) {
  return getAirconUnitConfigs().find((unit) => unit.id === id) ?? null;
}

export function friendlyError(error: unknown) {
  if (error instanceof WriteRefusedError) return error.message;
  if (error instanceof NotRegisteredError) return error.message;
  if (error instanceof DeviceConnectionError) {
    return "Unit is offline or unreachable on the LAN.";
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong talking to the aircon.";
}

export function isAirconConfigured() {
  return getAirconUnitConfigs().length > 0;
}

/** Match unit(s) by name fragment, e.g. "office" / "bedroom". */
export function resolveAirconUnits(which?: string | null): {
  ok: true;
  units: AirconUnitConfig[];
} | {
  ok: false;
  error: string;
} {
  const configs = getAirconUnitConfigs();
  if (configs.length === 0) {
    return {
      ok: false,
      error: "No aircons configured. Set AIRCON_1_HOST / AIRCON_2_HOST in .env.local.",
    };
  }

  const needle = which?.trim().toLowerCase();
  if (!needle) return { ok: true, units: configs };

  const matched = configs.filter((unit) =>
    unit.name.toLowerCase().includes(needle),
  );
  if (matched.length === 0) {
    return {
      ok: false,
      error: `No unit matching “${which}”. Available: ${configs.map((u) => u.name).join(", ")}.`,
    };
  }
  return { ok: true, units: matched };
}

export async function getAirconStatuses(options?: {
  bypassCache?: boolean;
}): Promise<AirconUnitStatus[]> {
  const configs = getAirconUnitConfigs();
  if (configs.length === 0) return [];

  return Promise.all(
    configs.map((config) => getAirconStatus(config.id, options)),
  );
}

export async function getAirconStatus(
  id: string,
  options?: { bypassCache?: boolean },
): Promise<AirconUnitStatus> {
  const config = getConfigById(id);
  if (!config) {
    return {
      id,
      name: "Unknown",
      host: "",
      online: false,
      power: false,
      mode: "auto",
      fan: "auto",
      targetTemp: 24,
      indoorTemp: null,
      outdoorTemp: null,
      energyKwh: null,
      error: "Unknown aircon unit.",
      fetchedAt: null,
      lastErrorAt: Date.now(),
      windUd: 0,
      windLr: 0,
      entrust: false,
      compressorDemand: null,
      defrosting: null,
      selfCleanActive: null,
      modelNo: null,
      modelNoRaw: null,
      activity: "offline",
    };
  }

  const previous = statusCache.get(config.id)?.status ?? null;

  if (!options?.bypassCache) {
    const cached = statusCache.get(config.id);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.status;
    }
  }

  try {
    const client = getClient(config);
    if (!client.getAirconId() || client.getAirconId() === getAirconOperatorId()) {
      await client.getDeviceInfo();
    }
    const device = await client.getStatus();
    const status = toUnitStatus(config, device);
    statusCache.set(config.id, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      status,
    });
    return status;
  } catch (error) {
    const message = friendlyError(error);
    const stillFresh =
      previous?.online &&
      previous.fetchedAt != null &&
      Date.now() - previous.fetchedAt < TRANSIENT_OFFLINE_GRACE_MS;

    // Transient poll failure: keep last-known as online/stale so controls stay
    // usable. Only flip to offline after the grace window with no success.
    if (stillFresh && previous) {
      const soft: AirconUnitStatus = {
        ...previous,
        lastErrorAt: Date.now(),
      };
      statusCache.set(config.id, {
        expiresAt: Date.now() + 3_000,
        status: soft,
      });
      return soft;
    }

    const status = offlineStatus(config, message, previous);
    statusCache.set(config.id, {
      expiresAt: Date.now() + Math.min(CACHE_TTL_MS, 5_000),
      status,
    });
    return status;
  }
}

export async function getAverageIndoorTemp(): Promise<number | null> {
  const { isClimateStale } = await import("@/lib/aircon/theme");
  const statuses = await getAirconStatuses();
  const temps = statuses
    .filter(
      (unit) =>
        unit.online &&
        !isClimateStale(unit.fetchedAt) &&
        typeof unit.indoorTemp === "number",
    )
    .map((unit) => unit.indoorTemp as number);
  if (temps.length === 0) return null;
  const sum = temps.reduce((total, temp) => total + temp, 0);
  return Math.round((sum / temps.length) * 10) / 10;
}

export async function getFreshIndoorTemps(): Promise<
  { id: string; name: string; temp: number; power: boolean }[]
> {
  const { isClimateStale } = await import("@/lib/aircon/theme");
  const statuses = await getAirconStatuses();
  return statuses
    .filter(
      (unit) =>
        unit.online &&
        !isClimateStale(unit.fetchedAt) &&
        typeof unit.indoorTemp === "number",
    )
    .map((unit) => ({
      id: unit.id,
      name: unit.name,
      temp: unit.indoorTemp as number,
      power: unit.power,
    }));
}

async function applyChanges(
  id: string,
  changes: {
    power?: boolean;
    mode?: AirconMode;
    targetTemp?: number;
    fan?: AirconFanSpeed;
    windDirectionUD?: number;
    windDirectionLR?: number;
    entrust?: boolean;
    isSelfCleanReset?: boolean;
    isSelfCleanOperation?: boolean;
  },
): Promise<AirconUnitStatus> {
  const config = getConfigById(id);
  if (!config) {
    throw new Error("Unknown aircon unit.");
  }

  const { withUnitCommandLock } = await import("@/lib/aircon/command-lock");
  const locked = await withUnitCommandLock(
    id,
    "device-write",
    async () => {
      const client = getClient(config);
      if (!client.status) {
        await client.getDeviceInfo();
        await client.getStatus();
      }
      const current = client.status;
      if (!current) {
        throw new Error("Could not read current aircon state.");
      }

      let next = current;
      if (changes.power !== undefined) {
        next = next.with({ operation: changes.power });
      }
      if (changes.mode !== undefined) {
        next = next.with({
          operationMode: labelToMode(changes.mode),
          operation: true,
        });
      }
      if (changes.targetTemp !== undefined) {
        const clamped = Math.min(30, Math.max(16, changes.targetTemp));
        const stepped = Math.round(clamped * 2) / 2;
        next = next.with({ presetTemp: stepped, operation: true });
      }
      if (changes.fan !== undefined) {
        next = next.with({
          airFlow: FAN_TO_AIRFLOW[changes.fan] ?? AIRFLOW_AUTO,
          operation: true,
        });
      }
      if (changes.windDirectionUD !== undefined) {
        const windDirectionUD = Math.min(4, Math.max(0, changes.windDirectionUD));
        next = next.with({
          windDirectionUD,
          entrust: false,
        });
      }
      if (changes.windDirectionLR !== undefined) {
        const windDirectionLR = Math.min(7, Math.max(0, changes.windDirectionLR));
        next = next.with({
          windDirectionLR,
          entrust: false,
        });
      }
      if (changes.entrust !== undefined) {
        next = next.with({ entrust: changes.entrust });
      }
      if (changes.isSelfCleanReset !== undefined) {
        next = next.with({
          isSelfCleanReset: changes.isSelfCleanReset,
          isSelfCleanOperation: changes.isSelfCleanOperation ?? false,
        });
      }

      // Skip write when requested state already matches confirmed device state
      const unchanged =
        next.operation === current.operation &&
        next.operationMode === current.operationMode &&
        next.airFlow === current.airFlow &&
        next.presetTemp === current.presetTemp &&
        next.windDirectionUD === current.windDirectionUD &&
        next.windDirectionLR === current.windDirectionLR &&
        next.entrust === current.entrust &&
        next.isSelfCleanReset === current.isSelfCleanReset &&
        next.isSelfCleanOperation === current.isSelfCleanOperation;
      if (unchanged && changes.isSelfCleanReset === undefined) {
        const status = toUnitStatus(config, current);
        statusCache.set(config.id, {
          expiresAt: Date.now() + CACHE_TTL_MS,
          status,
        });
        return status;
      }

      const device = await client.setStatus(next);
      const status = toUnitStatus(config, device);
      statusCache.set(config.id, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        status,
      });
      return status;
    },
    { ownerPrefix: process.env.HH_SERVICE_NAME ?? "app" },
  );

  if (!locked.ok) {
    throw new Error(locked.error);
  }
  return locked.value;
}

export async function setAirconPower(id: string, power: boolean) {
  const status = await applyChanges(id, { power });
  if (!power) {
    const { cancelActiveTimersForUnit } = await import("@/lib/aircon/timers");
    cancelActiveTimersForUnit(id);
  }
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", power ? "power on" : "power off");
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

export async function setAirconMode(id: string, mode: AirconMode) {
  const status = await applyChanges(id, { mode });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", `mode ${mode}`);
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

export async function setAirconTemp(id: string, targetTemp: number) {
  const status = await applyChanges(id, { targetTemp });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", `temp ${targetTemp}`);
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

export async function setAirconFan(id: string, fan: AirconFanSpeed) {
  const status = await applyChanges(id, { fan });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", `fan ${fan}`);
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

export async function setAirconVerticalAirflow(id: string, windUd: number) {
  const status = await applyChanges(id, { windDirectionUD: windUd });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", `windUd ${windUd}`);
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

export async function setAirconHorizontalAirflow(id: string, windLr: number) {
  const status = await applyChanges(id, { windDirectionLR: windLr });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", `windLr ${windLr}`);
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

export async function setAirconThreeDAuto(id: string, enabled: boolean) {
  const status = await applyChanges(id, { entrust: enabled });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { setManualOverride } = await import("@/lib/aircon/overrides");
  recordCommandSource(id, "manual", enabled ? "3d on" : "3d off");
  setManualOverride(id, "until_next", null, "manual");
  return status;
}

/** Best-effort cancel of an observed self-clean cycle (cannot be started remotely). */
export async function cancelAirconSelfClean(id: string) {
  const status = await applyChanges(id, {
    isSelfCleanReset: true,
    isSelfCleanOperation: false,
  });
  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  recordCommandSource(id, "manual", "self-clean cancel");
  return status;
}

export async function setAirconPreset(
  id: string,
  preset: {
    power?: boolean;
    targetTemp?: number;
    mode?: AirconMode;
    fan?: AirconFanSpeed;
  },
) {
  if (preset.power === false) {
    return applyChanges(id, { power: false });
  }
  return applyChanges(id, {
    power: true,
    targetTemp: preset.targetTemp,
    mode: preset.mode,
    fan: preset.fan,
  });
}

export async function applyRoomSettings(
  rooms: {
    unitId: string;
    power: boolean;
    mode?: AirconMode;
    targetTemp?: number;
    fan?: AirconFanSpeed;
    autoOffMinutes?: number | null;
    windUd?: number;
    windLr?: number;
    entrust?: boolean;
  }[],
  options?: {
    source?: string;
    detail?: string;
    /** Global auto-off override applied to powered-on rooms when room has none. */
    autoOffMinutes?: number | null;
    /** Mark manual override so schedules respect precedence. */
    setOverride?: boolean;
  },
): Promise<{
  ok: boolean;
  results: { unitId: string; name: string; ok: boolean; error?: string }[];
}> {
  const configs = getAirconUnitConfigs();
  const nameById = new Map(configs.map((unit) => [unit.id, unit.name]));
  const results: {
    unitId: string;
    name: string;
    ok: boolean;
    error?: string;
  }[] = [];

  const { recordCommandSource } = await import("@/lib/aircon/command-source");
  const { createAutoOffTimer, cancelActiveTimersForUnit } = await import(
    "@/lib/aircon/timers"
  );
  const { setManualOverride } = await import("@/lib/aircon/overrides");

  for (const room of rooms) {
    const name = nameById.get(room.unitId) ?? room.unitId;
    const notes: string[] = [];
    try {
      if (!configs.some((unit) => unit.id === room.unitId)) {
        throw new Error("Unknown aircon unit.");
      }
      await setAirconPreset(room.unitId, {
        power: room.power,
        mode: room.mode,
        targetTemp: room.targetTemp,
        fan: room.fan,
      });

      if (room.power) {
        try {
          if (room.entrust != null) {
            await applyChanges(room.unitId, { entrust: room.entrust });
          } else {
            if (room.windUd != null) {
              await applyChanges(room.unitId, {
                windDirectionUD: room.windUd,
              });
            }
            if (room.windLr != null) {
              await applyChanges(room.unitId, {
                windDirectionLR: room.windLr,
              });
            }
          }
        } catch (error) {
          notes.push(`airflow: ${friendlyError(error)}`);
        }
      }

      if (!room.power) {
        cancelActiveTimersForUnit(room.unitId);
      } else {
        const minutes =
          room.autoOffMinutes ?? options?.autoOffMinutes ?? null;
        if (minutes && minutes > 0) {
          createAutoOffTimer(room.unitId, minutes);
        }
      }

      if (options?.source) {
        recordCommandSource(room.unitId, options.source, options.detail);
      }
      if (options?.setOverride) {
        setManualOverride(room.unitId, "until_next", null, options.source ?? "manual");
      }

      results.push({
        unitId: room.unitId,
        name,
        ok: notes.length === 0,
        error: notes.length ? notes.join(" · ") : undefined,
      });
    } catch (error) {
      results.push({
        unitId: room.unitId,
        name,
        ok: false,
        error: friendlyError(error),
      });
    }
  }

  return {
    ok: results.length > 0 && results.every((row) => row.ok),
    results,
  };
}

export async function applyNamedClimatePreset(
  presetId: string,
  options?: { autoOffMinutes?: number | null },
): Promise<{
  ok: boolean;
  results: { unitId: string; name: string; ok: boolean; error?: string }[];
  error?: string;
}> {
  const { getClimatePreset } = await import("@/lib/aircon/preset-store");
  const preset = getClimatePreset(presetId);
  if (!preset) {
    return { ok: false, results: [], error: "Unknown preset." };
  }
  if (preset.rooms.length === 0) {
    return {
      ok: false,
      results: [],
      error: `No rooms configured for “${preset.name}”.`,
    };
  }

  const rooms = preset.rooms.map((room) => ({
    ...room,
    autoOffMinutes:
      options?.autoOffMinutes !== undefined
        ? options.autoOffMinutes
        : room.autoOffMinutes,
  }));

  const result = await applyRoomSettings(rooms, {
    source: "preset",
    detail: preset.name,
    setOverride: true,
  });

  return {
    ok: result.ok,
    results: result.results,
    error: result.results.length === 0 ? "No rooms matched." : undefined,
  };
}
