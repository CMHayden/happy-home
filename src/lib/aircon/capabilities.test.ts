import { describe, expect, it } from "vitest";
import {
  buildCapabilities,
  isSupported,
} from "@/lib/aircon/capabilities";

describe("buildCapabilities", () => {
  it("marks verified airflow as supported on modern model classes", () => {
    const caps = buildCapabilities({ modelNo: 1, modelNoRaw: 1 });
    expect(isSupported(caps.verticalAirflow)).toBe(true);
    expect(isSupported(caps.horizontalAirflow)).toBe(true);
    expect(isSupported(caps.threeDAuto)).toBe(true);
    expect(isSupported(caps.compressorDemand)).toBe(true);
  });

  it("does not treat high power / economy / allergen as supported", () => {
    const caps = buildCapabilities({ modelNo: 2, modelNoRaw: 2 });
    expect(caps.highPower).toBe("unsupported");
    expect(caps.economyMode).toBe("unsupported");
    expect(caps.allergenClear).toBe("unsupported");
    expect(caps.selfCleanStart).toBe("unsupported");
  });

  it("keeps silent as unknown without operation-data integration", () => {
    const caps = buildCapabilities({ modelNo: 1, modelNoRaw: 1 });
    expect(caps.silentMode).toBe("unknown");
    expect(isSupported(caps.silentMode)).toBe(false);
  });

  it("marks horizontal as unknown on legacy signatures unless observed", () => {
    const unknown = buildCapabilities({ modelNo: 0, modelNoRaw: 0 });
    expect(unknown.horizontalAirflow).toBe("unknown");
    expect(unknown.threeDAuto).toBe("unknown");
    const seen = buildCapabilities({
      modelNo: 0,
      modelNoRaw: 0,
      seenHorizontalPosition: true,
    });
    expect(seen.horizontalAirflow).toBe("supported");
  });
});
