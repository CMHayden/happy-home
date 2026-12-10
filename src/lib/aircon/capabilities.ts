/**
 * Device capability model for WF-RAC / Smart M-Air.
 *
 * Sources:
 * - Local DeviceStatus codec (ported from homebridge-mhi-wfrac)
 * - blues-sechseck/Mitsubishi-WF-RAC-Integration docs/wf-rac-module-reference.md
 *
 * Unknown must never be treated as supported.
 */

export type CapabilityState = "supported" | "unsupported" | "unknown";

export type DeviceCapabilities = {
  modelNo: number;
  modelNoRaw: number;
  verticalAirflow: CapabilityState;
  horizontalAirflow: CapabilityState;
  verticalSwing: CapabilityState;
  horizontalSwing: CapabilityState;
  threeDAuto: CapabilityState;
  highPower: CapabilityState;
  economyMode: CapabilityState;
  silentMode: CapabilityState;
  allergenClear: CapabilityState;
  selfCleanStart: CapabilityState;
  selfCleanStatus: CapabilityState;
  selfCleanCancel: CapabilityState;
  compressorDemand: CapabilityState;
  defrostState: CapabilityState;
  energySessionKwh: CapabilityState;
  errorCodes: CapabilityState;
  temperatureRangeC: { min: number; max: number; step: number };
  modes: CapabilityState;
  fanSpeeds: CapabilityState;
};

export type CapabilityNotes = Record<string, string>;

/** Human-readable notes for unsupported / unknown features. */
export const CAPABILITY_NOTES: CapabilityNotes = {
  highPower:
    "No verified setAirconStat / operation-data encoding for High Power on WF-RAC modules.",
  economyMode:
    "Hardware Economy cannot be set or read through the WF-RAC module; the Eco preset only raises the setpoint.",
  silentMode:
    "Silent uses a separate operation-data channel (code 0x21 / 0xDD). Not enabled here — some firmwares power off or lock the app when that channel is polled.",
  allergenClear:
    "Allergen Clear is a manufacturer maintenance cycle with no verified remote-start command on the wire.",
  selfCleanStart:
    "Self Clean cannot be started remotely; the official app has no start path either (IR remote only).",
  selfCleanCancel:
    "Cancel/reset bit exists in the airconStat codec for some model classes; treat as best-effort.",
  horizontalLegacy:
    "Legacy bus-signature units force left/right reporting to auto; 3D Auto may never latch.",
};

export function buildCapabilities(input: {
  modelNo: number;
  modelNoRaw: number;
  /** True once a non-auto horizontal position has been observed. */
  seenHorizontalPosition?: boolean;
}): DeviceCapabilities {
  const modern = input.modelNo === 1 || input.modelNo === 2;
  const horizontal: CapabilityState = modern
    ? "supported"
    : input.seenHorizontalPosition
      ? "supported"
      : "unknown";

  return {
    modelNo: input.modelNo,
    modelNoRaw: input.modelNoRaw,
    verticalAirflow: "supported",
    horizontalAirflow: horizontal,
    verticalSwing: "supported",
    horizontalSwing: horizontal,
    threeDAuto: modern ? "supported" : "unknown",
    highPower: "unsupported",
    economyMode: "unsupported",
    silentMode: "unknown",
    allergenClear: "unsupported",
    selfCleanStart: "unsupported",
    selfCleanStatus: modern ? "supported" : "unknown",
    selfCleanCancel: modern ? "supported" : "unsupported",
    compressorDemand: "supported",
    defrostState: "supported",
    energySessionKwh: "supported",
    errorCodes: "supported",
    temperatureRangeC: { min: 16, max: 30, step: 0.5 },
    modes: "supported",
    fanSpeeds: "supported",
  };
}

export function isSupported(state: CapabilityState) {
  return state === "supported";
}

export const VERTICAL_AIRFLOW_OPTIONS = [
  { value: 0, label: "Swing", short: "Swing" },
  { value: 1, label: "Highest", short: "High" },
  { value: 2, label: "Upper mid", short: "Up" },
  { value: 3, label: "Lower mid", short: "Mid" },
  { value: 4, label: "Lowest", short: "Low" },
] as const;

export const HORIZONTAL_AIRFLOW_OPTIONS = [
  { value: 0, label: "Auto", short: "Auto" },
  { value: 1, label: "Far left", short: "L2" },
  { value: 2, label: "Left", short: "L1" },
  { value: 3, label: "Centre", short: "C" },
  { value: 4, label: "Right", short: "R1" },
  { value: 5, label: "Far right", short: "R2" },
  { value: 6, label: "Left + right", short: "L+R" },
  { value: 7, label: "Spot", short: "Spot" },
] as const;
