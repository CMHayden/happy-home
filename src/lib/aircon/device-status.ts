/**
 * Decode/encode WF-RAC airconStat blobs.
 * Ported from homebridge-mhi-wfrac (MIT).
 */

import { appendCrc16 } from "@/lib/aircon/crc16";
import {
  INDOOR_TEMPERATURES,
  OUTDOOR_TEMPERATURES,
} from "@/lib/aircon/temperature-tables";
import type { AirconMode } from "@/lib/aircon/types";

export const OPERATION_MODE = {
  AUTO: 0,
  COOL: 1,
  HEAT: 2,
  FAN: 3,
  DRY: 4,
} as const;

export type OperationMode =
  (typeof OPERATION_MODE)[keyof typeof OPERATION_MODE];

export const AIRFLOW_AUTO = 0;

export type AirconSettings = {
  operation: boolean;
  operationMode: OperationMode;
  airFlow: number;
  presetTemp: number;
  windDirectionUD: number;
  windDirectionLR: number;
  entrust: boolean;
  isVacantProperty: boolean;
};

const STATE_LENGTH = 18;
const EMPTY_TRAILER = [1, 0xff, 0xff, 0xff, 0xff];
const SEGMENT_TEMPERATURE = 0x80;
const SEGMENT_ENERGY = 0x94;
const SEGMENT_OUTDOOR = 0x10;
const SEGMENT_INDOOR = 0x20;

const CMD_MODE_BITS: Record<number, number> = {
  0: 0x20,
  1: 0x28,
  2: 0x30,
  3: 0x2c,
  4: 0x24,
};
const RCV_MODE_BITS: Record<number, number> = {
  0: 0x00,
  1: 0x08,
  2: 0x10,
  3: 0x0c,
  4: 0x04,
};
const CMD_AIRFLOW_BITS: Record<number, number> = {
  0: 0x0f,
  1: 0x08,
  2: 0x09,
  3: 0x0a,
  4: 0x0e,
};
const RCV_AIRFLOW_BITS: Record<number, number> = {
  0: 0x07,
  1: 0x00,
  2: 0x01,
  3: 0x02,
  4: 0x06,
};
const CMD_WIND_UD_BITS: Record<number, [number, number]> = {
  0: [0xc0, 0x80],
  1: [0x80, 0x80],
  2: [0x80, 0x90],
  3: [0x80, 0xa0],
  4: [0x80, 0xb0],
};
const CMD_WIND_LR_BITS: Record<number, [number, number]> = {
  0: [0x03, 0x10],
  1: [0x02, 0x10],
  2: [0x02, 0x11],
  3: [0x02, 0x12],
  4: [0x02, 0x13],
  5: [0x02, 0x14],
  6: [0x02, 0x15],
  7: [0x02, 0x16],
};

const MODE_TO_LABEL: Record<OperationMode, AirconMode> = {
  [OPERATION_MODE.AUTO]: "auto",
  [OPERATION_MODE.COOL]: "cool",
  [OPERATION_MODE.HEAT]: "heat",
  [OPERATION_MODE.FAN]: "fan",
  [OPERATION_MODE.DRY]: "dry",
};

const LABEL_TO_MODE: Record<AirconMode, OperationMode> = {
  auto: OPERATION_MODE.AUTO,
  cool: OPERATION_MODE.COOL,
  heat: OPERATION_MODE.HEAT,
  fan: OPERATION_MODE.FAN,
  dry: OPERATION_MODE.DRY,
};

function indexOf(value: number, candidates: readonly number[]): number {
  return candidates.indexOf(value);
}

export function modeToLabel(mode: OperationMode): AirconMode {
  return MODE_TO_LABEL[mode] ?? "auto";
}

export function labelToMode(mode: AirconMode): OperationMode {
  return LABEL_TO_MODE[mode] ?? OPERATION_MODE.AUTO;
}

export class DeviceStatus implements AirconSettings {
  operation = false;
  operationMode: OperationMode = OPERATION_MODE.AUTO;
  airFlow = AIRFLOW_AUTO;
  presetTemp = 25;
  windDirectionUD = 0;
  windDirectionLR = 0;
  entrust = false;
  isVacantProperty = false;

  coolHotJudge = false;
  modelNoRaw = 0;
  modelNo = 0;
  isSelfCleanOperation = false;
  isSelfCleanReset = false;
  /** Indoor unit requesting compressor (state[9] & 0x02). */
  compressorDemand = false;
  /** Defrost cycle flag (state[9] & 0x01). */
  defrosting = false;
  errorCode = "00";
  indoorTemp: number | null = null;
  outdoorTemp: number | null = null;
  /** Session / run energy from segment 0x94, kWh in 0.25 steps. */
  electric = 0;

  static fromBase64(base64: string): DeviceStatus {
    const bytes = [...Buffer.from(base64.trim(), "base64")];
    const commandSegments = bytes[STATE_LENGTH];
    const receiveStart = commandSegments * 4 + STATE_LENGTH + 3;
    const state = bytes.slice(receiveStart, receiveStart + STATE_LENGTH);
    if (state.length < STATE_LENGTH) {
      throw new Error(`airconStat too short (${bytes.length} bytes)`);
    }
    const segments = bytes.slice(
      receiveStart + STATE_LENGTH + 1,
      bytes.length - 2,
    );

    const status = new DeviceStatus();
    status.operation = (state[2] & 0x03) === 0x01;
    status.operationMode = Math.max(
      0,
      indexOf(state[2] & 0x3c, [0x08, 0x10, 0x0c, 0x04]) + 1,
    ) as OperationMode;
    status.airFlow = indexOf(state[3] & 0x0f, [0x07, 0x00, 0x01, 0x02, 0x06]);
    status.windDirectionUD =
      (state[2] & 0xc0) === 0x40
        ? 0
        : indexOf(state[3] & 0xf0, [0x00, 0x10, 0x20, 0x30]) + 1;
    status.windDirectionLR =
      (state[12] & 0x03) === 0x01
        ? 0
        : indexOf(state[11] & 0x1f, [0, 1, 2, 3, 4, 5, 6]) + 1;
    status.presetTemp = state[4] / 2;
    status.entrust = (state[12] & 0x0c) === 0x04;
    status.coolHotJudge = (state[8] & 0x08) === 0;
    status.modelNoRaw = state[0] & 0x7f;
    status.modelNo =
      status.modelNoRaw === 3 ? 2 : indexOf(status.modelNoRaw, [0, 1, 2]);
    status.isVacantProperty = (state[10] & 0x01) !== 0;
    if (status.modelNo === 1 || status.modelNo === 2) {
      status.isSelfCleanOperation = (state[15] & 0x01) !== 0;
    }
    // Protocol §4.6 / §4.1 — free on every getAirconStat (no operation-data poll)
    status.compressorDemand = (state[9] & 0x02) !== 0;
    status.defrosting = (state[9] & 0x01) !== 0;

    const code = state[6] & 0x7f;
    if (state[6] & 0x80) {
      status.errorCode = `M${String(code).padStart(2, "0")}`;
    } else {
      status.errorCode = code === 0 ? "00" : `E${code}`;
    }

    for (let i = 0; i + 3 < segments.length; i += 4) {
      const [tag, sub, value, high] = segments.slice(i, i + 4);
      if (tag === SEGMENT_TEMPERATURE && sub === SEGMENT_OUTDOOR) {
        status.outdoorTemp = OUTDOOR_TEMPERATURES[value] ?? null;
      } else if (tag === SEGMENT_TEMPERATURE && sub === SEGMENT_INDOOR) {
        status.indoorTemp = INDOOR_TEMPERATURES[value] ?? null;
      } else if (tag === SEGMENT_ENERGY && sub === SEGMENT_OUTDOOR) {
        status.electric = ((high << 8) | value) * 0.25;
      }
    }
    return status;
  }

  with(
    changes: Partial<AirconSettings> &
      Partial<
        Pick<
          DeviceStatus,
          | "isSelfCleanOperation"
          | "isSelfCleanReset"
          | "compressorDemand"
          | "defrosting"
        >
      >,
  ): DeviceStatus {
    const next = new DeviceStatus();
    Object.assign(next, this, changes);
    return next;
  }

  toBase64(): string {
    const command = appendCrc16([...this.commandBytes(), ...EMPTY_TRAILER]);
    const receive = appendCrc16([...this.receiveBytes(), ...EMPTY_TRAILER]);
    return Buffer.from([...command, ...receive]).toString("base64");
  }

  private emptyState(): number[] {
    const state = new Array<number>(STATE_LENGTH).fill(0);
    state[5] = 0xff;
    return state;
  }

  private commandBytes(): number[] {
    const state = this.emptyState();
    state[2] |= this.operation ? 0x03 : 0x02;
    state[2] |= CMD_MODE_BITS[this.operationMode] ?? 0;
    state[3] |= CMD_AIRFLOW_BITS[this.airFlow] ?? CMD_AIRFLOW_BITS[AIRFLOW_AUTO];
    const [ud2, ud3] = CMD_WIND_UD_BITS[this.windDirectionUD] ?? [0, 0];
    state[2] |= ud2;
    state[3] |= ud3;
    const [lr12, lr11] = CMD_WIND_LR_BITS[this.windDirectionLR] ?? [0, 0];
    state[12] |= lr12;
    state[11] |= lr11;
    state[4] |= Math.floor(this.presetTemp / 0.5) | 0x80;
    state[12] |= this.entrust ? 0x0c : 0x08;
    if (!this.coolHotJudge) {
      state[8] |= 0x08;
    }
    if (this.modelNo === 1) {
      state[10] |= this.isVacantProperty ? 0x01 : 0;
    }
    if (this.modelNo === 1 || this.modelNo === 2) {
      state[10] |= this.isSelfCleanReset ? 0x04 : 0;
      state[12] |= this.isSelfCleanOperation ? 0x90 : 0x80;
    }
    return state;
  }

  private receiveBytes(): number[] {
    const state = this.emptyState();
    state[0] |= this.modelNoRaw & 0x7f;
    if (this.operation) {
      state[2] |= 0x01;
    }
    state[2] |= RCV_MODE_BITS[this.operationMode] ?? 0;
    state[3] |= RCV_AIRFLOW_BITS[this.airFlow] ?? RCV_AIRFLOW_BITS[AIRFLOW_AUTO];
    if (this.windDirectionUD === 0) {
      state[2] |= 0x40;
    } else if (this.windDirectionUD >= 2 && this.windDirectionUD <= 4) {
      state[3] |= (this.windDirectionUD - 1) * 0x10;
    }
    if (this.windDirectionLR === 0) {
      state[12] |= 0x01;
    } else if (this.windDirectionLR >= 1 && this.windDirectionLR <= 7) {
      state[11] |= this.windDirectionLR - 1;
    }
    state[4] |= Math.floor(this.presetTemp / 0.5);
    if (this.entrust) {
      state[12] |= 0x04;
    }
    if (!this.coolHotJudge) {
      state[8] |= 0x08;
    }
    if (this.modelNo === 1) {
      state[10] |= this.isVacantProperty ? 0x01 : 0;
    }
    if (this.modelNo === 1 || this.modelNo === 2) {
      state[12] |= this.isSelfCleanOperation ? 0x90 : 0x80;
    }
    return state;
  }
}
