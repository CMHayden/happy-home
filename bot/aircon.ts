/**
 * Discord bot aircon helpers. Uses the shared WF-RAC runtime (no server-only).
 */
export {
  friendlyError,
  getAirconStatus,
  getAirconStatuses,
  isAirconConfigured,
  resolveAirconUnits,
  setAirconPreset,
} from "../src/lib/aircon/runtime";
export type { AirconUnitStatus } from "../src/lib/aircon/types";
