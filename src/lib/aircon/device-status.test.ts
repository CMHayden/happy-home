import { describe, expect, it } from "vitest";
import { DeviceStatus, OPERATION_MODE } from "@/lib/aircon/device-status";

describe("DeviceStatus round-trip", () => {
  it("preserves power, mode, fan, setpoint and airflow axes", () => {
    const status = new DeviceStatus();
    status.operation = true;
    status.operationMode = OPERATION_MODE.COOL;
    status.airFlow = 2;
    status.presetTemp = 22;
    status.windDirectionUD = 3;
    status.windDirectionLR = 4;
    status.entrust = false;
    status.modelNo = 1;
    status.modelNoRaw = 1;

    const decoded = DeviceStatus.fromBase64(status.toBase64());
    expect(decoded.operation).toBe(true);
    expect(decoded.operationMode).toBe(OPERATION_MODE.COOL);
    expect(decoded.airFlow).toBe(2);
    expect(decoded.presetTemp).toBe(22);
    expect(decoded.windDirectionUD).toBe(3);
    expect(decoded.windDirectionLR).toBe(4);
    expect(decoded.entrust).toBe(false);
  });

  it("with() preserves unrelated settings when changing one field", () => {
    const status = new DeviceStatus();
    status.operation = true;
    status.operationMode = OPERATION_MODE.HEAT;
    status.airFlow = 3;
    status.presetTemp = 24;
    status.windDirectionUD = 2;
    status.windDirectionLR = 5;
    status.entrust = false;

    const next = status.with({ windDirectionUD: 4 });
    expect(next.windDirectionUD).toBe(4);
    expect(next.entrust).toBe(false);
    expect(next.operationMode).toBe(OPERATION_MODE.HEAT);
    expect(next.airFlow).toBe(3);
    expect(next.presetTemp).toBe(24);
    expect(next.windDirectionLR).toBe(5);
  });

  it("enabling 3D auto is encoded via entrust", () => {
    const status = new DeviceStatus();
    status.operation = true;
    status.operationMode = OPERATION_MODE.COOL;
    status.modelNo = 1;
    status.modelNoRaw = 1;
    status.entrust = true;
    const decoded = DeviceStatus.fromBase64(status.toBase64());
    expect(decoded.entrust).toBe(true);
  });
});
