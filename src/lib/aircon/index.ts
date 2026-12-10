import "server-only";

export {
  applyNamedClimatePreset,
  cancelAirconSelfClean,
  friendlyError,
  getAirconStatuses,
  getAirconStatus,
  getAverageIndoorTemp,
  getFreshIndoorTemps,
  isAirconConfigured,
  resolveAirconUnits,
  setAirconFan,
  setAirconHorizontalAirflow,
  setAirconMode,
  setAirconPower,
  setAirconPreset,
  setAirconTemp,
  setAirconThreeDAuto,
  setAirconVerticalAirflow,
} from "@/lib/aircon/runtime";
