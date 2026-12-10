import { randomUUID } from "node:crypto";
import type { AirconUnitConfig } from "@/lib/aircon/types";

const DEFAULT_PORT = 51443;

let cachedOperatorId: string | null = null;

export function getAirconOperatorId() {
  const fromEnv = process.env.AIRCON_OPERATOR_ID?.trim();
  if (fromEnv) return fromEnv.slice(0, 36);
  if (!cachedOperatorId) {
    cachedOperatorId = randomUUID();
  }
  return cachedOperatorId;
}

export function getAirconUnitConfigs(): AirconUnitConfig[] {
  const units: AirconUnitConfig[] = [];

  for (const index of [1, 2, 3, 4] as const) {
    const host = process.env[`AIRCON_${index}_HOST`]?.trim();
    if (!host) continue;
    const name =
      process.env[`AIRCON_${index}_NAME`]?.trim() || `Aircon ${index}`;
    const portRaw = process.env[`AIRCON_${index}_PORT`]?.trim();
    const port = portRaw ? Number(portRaw) : DEFAULT_PORT;
    units.push({
      id: `aircon-${index}`,
      name,
      host,
      port: Number.isFinite(port) && port > 0 ? port : DEFAULT_PORT,
    });
  }

  return units;
}

export function getAirconTimezone() {
  return process.env.AIRCON_TIMEZONE?.trim() || "Australia/Perth";
}
