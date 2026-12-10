export const AIRCON_MODES = ["auto", "cool", "heat", "dry", "fan"] as const;

export type AirconMode = (typeof AIRCON_MODES)[number];

export const AIRCON_FAN_SPEEDS = [
  "auto",
  "quiet",
  "low",
  "medium",
  "high",
] as const;

export type AirconFanSpeed = (typeof AIRCON_FAN_SPEEDS)[number];

export type AirconUnitConfig = {
  id: string;
  name: string;
  host: string;
  port: number;
};

export type AirconActivity =
  | "off"
  | "idle"
  | "cooling"
  | "heating"
  | "drying"
  | "fan"
  | "defrosting"
  | "self_clean"
  | "offline"
  | "unknown";

export type AirconUnitStatus = {
  id: string;
  name: string;
  host: string;
  online: boolean;
  power: boolean;
  mode: AirconMode;
  fan: AirconFanSpeed;
  targetTemp: number;
  indoorTemp: number | null;
  outdoorTemp: number | null;
  /** Energy of the current run / session, kWh (0.25 steps). */
  energyKwh: number | null;
  error: string | null;
  /** Epoch ms of last successful device read. */
  fetchedAt: number | null;
  /** Epoch ms of last failed communication attempt. */
  lastErrorAt: number | null;
  /** Vertical vane: 0 swing … 4. */
  windUd: number;
  /** Horizontal vane: 0 auto … 7. */
  windLr: number;
  /** 3D Auto / Entrust. */
  entrust: boolean;
  compressorDemand: boolean | null;
  defrosting: boolean | null;
  selfCleanActive: boolean | null;
  modelNo: number | null;
  modelNoRaw: number | null;
  activity: AirconActivity;
};

export type AirconActionResult =
  | { ok: true; status: AirconUnitStatus }
  | { ok: false; error: string };
