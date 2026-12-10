"use server";

import { revalidatePath } from "next/cache";
import {
  applyNamedClimatePreset,
  cancelAirconSelfClean,
  friendlyError,
  getAirconStatuses,
  setAirconFan,
  setAirconHorizontalAirflow,
  setAirconMode,
  setAirconPower,
  setAirconTemp,
  setAirconThreeDAuto,
  setAirconVerticalAirflow,
} from "@/lib/aircon";
import {
  type HistoryDashboardData,
  type HistoryRange,
} from "@/lib/aircon/analytics";
import { getHistoryDashboard } from "@/lib/aircon/history";
import {
  cancelActiveTimersForUnit,
  cancelTimer,
  createAutoOffTimer,
  getActiveTimerForUnit,
} from "@/lib/aircon/timers";
import {
  AIRCON_FAN_SPEEDS,
  AIRCON_MODES,
  type AirconFanSpeed,
  type AirconMode,
} from "@/lib/aircon/types";
import { getSession } from "@/lib/session";

export type AirconActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };

async function requireSession() {
  const session = await getSession();
  if (!session) return null;
  return session;
}

function revalidateClimate() {
  revalidatePath("/climate");
  revalidatePath("/");
  revalidatePath("/wallpage");
}

export async function refreshAirconStatuses(): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    await getAirconStatuses({ bypassCache: true });
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function toggleAirconPower(
  unitId: string,
  power: boolean,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    await setAirconPower(unitId, power);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function changeAirconMode(
  unitId: string,
  mode: string,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  if (!AIRCON_MODES.includes(mode as AirconMode)) {
    return { ok: false, error: "Unknown mode." };
  }
  try {
    await setAirconMode(unitId, mode as AirconMode);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function changeAirconTemp(
  unitId: string,
  targetTemp: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  if (!Number.isFinite(targetTemp)) {
    return { ok: false, error: "Invalid temperature." };
  }
  try {
    await setAirconTemp(unitId, targetTemp);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function changeAirconFan(
  unitId: string,
  fan: string,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  if (!AIRCON_FAN_SPEEDS.includes(fan as AirconFanSpeed)) {
    return { ok: false, error: "Unknown fan speed." };
  }
  try {
    await setAirconFan(unitId, fan as AirconFanSpeed);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function changeAirconVerticalAirflow(
  unitId: string,
  windUd: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  if (!Number.isInteger(windUd) || windUd < 0 || windUd > 4) {
    return { ok: false, error: "Invalid vertical airflow." };
  }
  try {
    await setAirconVerticalAirflow(unitId, windUd);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function changeAirconHorizontalAirflow(
  unitId: string,
  windLr: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  if (!Number.isInteger(windLr) || windLr < 0 || windLr > 7) {
    return { ok: false, error: "Invalid horizontal airflow." };
  }
  try {
    await setAirconHorizontalAirflow(unitId, windLr);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function changeAirconThreeDAuto(
  unitId: string,
  enabled: boolean,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    await setAirconThreeDAuto(unitId, enabled);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function cancelAirconSelfCleanAction(
  unitId: string,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    await cancelAirconSelfClean(unitId);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function applyClimatePresetAction(
  presetId: string,
  autoOffMinutes?: number | null,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const result = await applyNamedClimatePreset(presetId, {
      autoOffMinutes: autoOffMinutes ?? null,
    });
    revalidateClimate();
    if (result.results.length === 0) {
      return { ok: false, error: result.error ?? "No rooms matched." };
    }
    const failed = result.results.filter((row) => !row.ok);
    if (failed.length === result.results.length) {
      return {
        ok: false,
        error: failed.map((row) => `${row.name}: ${row.error}`).join(" · "),
      };
    }
    if (failed.length > 0) {
      return {
        ok: true,
        message: `Partial: ${failed.map((row) => row.name).join(", ")} failed.`,
      };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function queryClimateHistoryAction(
  range: HistoryRange,
  unitId: string,
): Promise<HistoryDashboardData | { error: string }> {
  if (!(await requireSession())) {
    return { error: "Not signed in." };
  }
  if (range !== "24h" && range !== "7d" && range !== "30d") {
    return { error: "Invalid range." };
  }
  return getHistoryDashboard({
    range,
    unitId: unitId === "all" ? "all" : unitId,
  });
}

export async function setClimateTimerAction(
  unitId: string,
  durationMinutes: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    createAutoOffTimer(unitId, durationMinutes);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function cancelClimateTimerAction(
  unitId: string,
  timerId?: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    if (typeof timerId === "number") {
      cancelTimer(timerId);
    } else {
      cancelActiveTimersForUnit(unitId);
    }
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function getClimateTimerAction(unitId: string) {
  if (!(await requireSession())) return null;
  return getActiveTimerForUnit(unitId);
}

function presetResultMessage(
  result: {
    ok: boolean;
    results: { name: string; ok: boolean; error?: string }[];
    error?: string;
  },
): AirconActionResult {
  if (result.results.length === 0) {
    return { ok: false, error: result.error ?? "No rooms matched." };
  }
  const failed = result.results.filter((row) => !row.ok);
  if (failed.length === result.results.length) {
    return {
      ok: false,
      error: failed.map((row) => `${row.name}: ${row.error}`).join(" · "),
    };
  }
  if (failed.length > 0) {
    return {
      ok: true,
      message: `Partial: ${failed.map((row) => row.name).join(", ")} failed.`,
    };
  }
  return { ok: true };
}

export async function saveClimatePresetAction(
  input: {
    id?: string;
    name: string;
    description?: string;
    icon: string;
    colorToken: string;
    rooms: {
      unitId: string;
      power: boolean;
      mode?: string;
      targetTemp?: number;
      fan?: string;
      autoOffMinutes?: number | null;
    }[];
  },
  applyAfter?: boolean,
): Promise<AirconActionResult & { presetId?: string }> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { createClimatePreset, updateClimatePreset } = await import(
      "@/lib/aircon/preset-store"
    );
    const payload = {
      name: input.name,
      description: input.description,
      icon: input.icon as never,
      colorToken: input.colorToken as never,
      rooms: input.rooms as never,
    };
    const preset = input.id
      ? updateClimatePreset(input.id, payload)
      : createClimatePreset(payload);

    if (applyAfter) {
      const result = await applyNamedClimatePreset(preset.id);
      revalidateClimate();
      const message = presetResultMessage(result);
      return { ...message, presetId: preset.id };
    }

    revalidateClimate();
    return { ok: true, presetId: preset.id };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function duplicateClimatePresetAction(
  presetId: string,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { duplicateClimatePreset } = await import("@/lib/aircon/preset-store");
    duplicateClimatePreset(presetId);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function deleteClimatePresetAction(
  presetId: string,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { deleteClimatePreset } = await import("@/lib/aircon/preset-store");
    deleteClimatePreset(presetId);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function pinClimatePresetAction(
  presetId: string,
  pinned: boolean,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { setPresetPinned } = await import("@/lib/aircon/preset-store");
    setPresetPinned(presetId, pinned);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function reorderPinnedPresetsAction(
  orderedIds: string[],
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { reorderPinnedPresets } = await import("@/lib/aircon/preset-store");
    reorderPinnedPresets(orderedIds);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function restoreDefaultPresetsAction(): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { restoreDefaultPresets } = await import("@/lib/aircon/preset-store");
    restoreDefaultPresets();
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function saveClimateScheduleAction(
  input: {
    id?: number;
    name: string;
    description?: string;
    enabled?: boolean;
    days: number[];
    startTime: string;
    endTime?: string | null;
    actionType: "preset" | "custom";
    presetId?: string | null;
    rooms?: {
      unitId: string;
      power: boolean;
      mode?: string;
      targetTemp?: number;
      fan?: string;
      autoOffMinutes?: number | null;
    }[] | null;
  },
): Promise<AirconActionResult & { scheduleId?: number }> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { createClimateSchedule, updateClimateSchedule } = await import(
      "@/lib/aircon/schedule-store"
    );
    const payload = input as never;
    const schedule = input.id
      ? updateClimateSchedule(input.id, payload)
      : createClimateSchedule(payload);
    revalidateClimate();
    return { ok: true, scheduleId: schedule.id };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function duplicateClimateScheduleAction(
  scheduleId: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { duplicateClimateSchedule } = await import(
      "@/lib/aircon/schedule-store"
    );
    duplicateClimateSchedule(scheduleId);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function deleteClimateScheduleAction(
  scheduleId: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { deleteClimateSchedule } = await import(
      "@/lib/aircon/schedule-store"
    );
    deleteClimateSchedule(scheduleId);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function setClimateScheduleEnabledAction(
  scheduleId: number,
  enabled: boolean,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { setScheduleEnabled } = await import("@/lib/aircon/schedule-store");
    setScheduleEnabled(scheduleId, enabled);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function runClimateScheduleNowAction(
  scheduleId: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { runScheduleNow } = await import("@/lib/aircon/schedule-engine");
    const result = await runScheduleNow(scheduleId);
    revalidateClimate();
    return presetResultMessage(result);
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function saveClimateAutomationAction(input: {
  id?: number;
  name: string;
  description?: string;
  triggerType:
    | "threshold"
    | "adaptive_comfort"
    | "weather_suggest"
    | "weather_auto"
    | "natural_cooling"
    | "long_running";
  config: import("@/lib/aircon/automation-types").AutomationConfig;
  enabled?: boolean;
}): Promise<AirconActionResult & { automationId?: number }> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { createClimateAutomation, updateClimateAutomation } = await import(
      "@/lib/aircon/automation-store"
    );
    const record = input.id
      ? updateClimateAutomation(input.id, {
          name: input.name,
          description: input.description,
          triggerType: input.triggerType,
          config: input.config,
          enabled: input.enabled,
        })
      : createClimateAutomation({
          name: input.name,
          description: input.description,
          triggerType: input.triggerType,
          config: input.config,
          enabled: false,
        });
    revalidateClimate();
    return { ok: true, automationId: record.id };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function setClimateAutomationEnabledAction(
  automationId: number,
  enabled: boolean,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { setAutomationEnabled } = await import(
      "@/lib/aircon/automation-store"
    );
    setAutomationEnabled(automationId, enabled);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function deleteClimateAutomationAction(
  automationId: number,
): Promise<AirconActionResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { deleteClimateAutomation } = await import(
      "@/lib/aircon/automation-store"
    );
    deleteClimateAutomation(automationId);
    revalidateClimate();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}

export async function dryRunClimateAutomationAction(
  automationId: number,
): Promise<
  AirconActionResult & {
    dryRun?: {
      wouldOperateEquipment: boolean;
      evaluations: {
        unitId: string | null;
        decision: string;
        reasons: string[];
      }[];
    };
  }
> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  try {
    const { dryRunAutomation } = await import(
      "@/lib/aircon/automation-engine"
    );
    const units = await getAirconStatuses();
    const result = dryRunAutomation(automationId, {
      now: new Date(),
      units,
      weather: null,
    });
    return {
      ok: true,
      dryRun: {
        wouldOperateEquipment: result.wouldOperateEquipment,
        evaluations: result.evaluations.map((e) => ({
          unitId: e.unitId,
          decision: e.decision,
          reasons: e.reasons,
        })),
      },
      message: result.wouldOperateEquipment
        ? "Would operate equipment (dry-run only — no commands sent)."
        : "Would not operate equipment with current data.",
    };
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }
}
