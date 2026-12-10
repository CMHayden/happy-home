import { describe, expect, it } from "vitest";
import {
  colorTokenToBg,
  summarizePresetRooms,
  type ClimatePresetRoomSetting,
} from "@/lib/aircon/preset-types";

describe("preset helpers", () => {
  it("maps colour tokens to existing bg classes", () => {
    expect(colorTokenToBg("lavender-light")).toBe("bg-lavender-light");
    expect(colorTokenToBg("peach")).toBe("bg-peach");
  });

  it("summarises per-room settings", () => {
    const rooms: ClimatePresetRoomSetting[] = [
      {
        unitId: "aircon-1",
        power: true,
        mode: "cool",
        targetTemp: 22,
        fan: "quiet",
        autoOffMinutes: 120,
      },
      { unitId: "aircon-2", power: false },
    ];
    const summary = summarizePresetRooms(
      rooms,
      new Map([
        ["aircon-1", "Bedroom"],
        ["aircon-2", "Office"],
      ]),
    );
    expect(summary).toContain("Bedroom");
    expect(summary).toContain("22°");
    expect(summary).toContain("Office off");
  });
});
