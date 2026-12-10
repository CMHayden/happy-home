import type { AirconFanSpeed, AirconMode } from "@/lib/aircon/types";

export const AUTOMATION_TRIGGER_TYPES = [
  "threshold",
  "adaptive_comfort",
  "weather_suggest",
  "weather_auto",
  "natural_cooling",
  "long_running",
] as const;

export type AutomationTriggerType = (typeof AUTOMATION_TRIGGER_TYPES)[number];

/**
 * Precedence (lower number = higher priority for conflict messaging).
 * Manual / preset / override / schedule are outside this table but always win.
 */
export const AUTOMATION_PRIORITY = {
  adaptive_comfort: 40,
  threshold: 50,
  weather_auto: 55,
  weather_suggest: 60,
  natural_cooling: 65,
  long_running: 70,
} as const;

export type AutomationAction = {
  type: "cool" | "heat" | "preset" | "notify" | "suggest_preset" | "off";
  targetTemp?: number;
  mode?: AirconMode;
  fan?: AirconFanSpeed;
  presetId?: string | null;
};

export type AutomationConfig = {
  unitIds: string[];
  days?: number[];
  timeStart?: string | null;
  timeEnd?: string | null;
  cooldownMinutes?: number;
  hysteresisC?: number;
  minOnMinutes?: number;
  /** Threshold */
  comparator?: "above" | "below";
  thresholdC?: number;
  /** Adaptive comfort */
  readyTime?: string;
  earliestStart?: string;
  latestStart?: string;
  fallbackStart?: string | null;
  bufferMinutes?: number;
  autoOffMinutes?: number | null;
  /** Weather */
  forecastMaxC?: number;
  outdoorDeltaC?: number;
  /** Long-running */
  poweredOnHours?: number;
  action: AutomationAction;
};

export type ClimateAutomationRecord = {
  id: number;
  name: string;
  description: string;
  triggerType: AutomationTriggerType;
  config: AutomationConfig;
  enabled: boolean;
  priority: number;
  lastEvaluatedAt: string | null;
  lastTriggeredAt: string | null;
  lastResult: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AutomationStateRecord = {
  automationId: number;
  unitId: string;
  armed: boolean;
  lastFireAt: string | null;
  plannedStartAt: string | null;
  committedStartAt: string | null;
  metaJson: string | null;
  updatedAt: string;
};

export type AutomationDecision =
  | "would_run"
  | "run"
  | "skip"
  | "notify"
  | "blocked";

export type AutomationEvaluation = {
  automationId: number;
  unitId: string | null;
  decision: AutomationDecision;
  reasons: string[];
  action?: AutomationAction;
  plannedStartAt?: string | null;
  estimateMinutes?: { low: number; high: number } | null;
  confidence?: "low" | "medium" | "high" | null;
};

export const AUTOMATION_TEMPLATES: {
  id: string;
  name: string;
  description: string;
  triggerType: AutomationTriggerType;
  config: Partial<AutomationConfig> & { action: AutomationAction };
  toneBg: string;
}[] = [
  {
    id: "tpl-bedroom-hot",
    name: "Keep bedroom comfortable",
    description: "Cool the bedroom when it gets too warm.",
    triggerType: "threshold",
    toneBg: "bg-lavender-light",
    config: {
      comparator: "above",
      thresholdC: 28,
      hysteresisC: 1,
      cooldownMinutes: 60,
      action: { type: "cool", targetTemp: 24, mode: "cool", fan: "auto" },
    },
  },
  {
    id: "tpl-workday",
    name: "Workday cooling",
    description: "Weekday office cooling during work hours.",
    triggerType: "threshold",
    toneBg: "bg-lavender-light",
    config: {
      comparator: "above",
      thresholdC: 27,
      hysteresisC: 1,
      days: [1, 2, 3, 4, 5],
      timeStart: "08:00",
      timeEnd: "18:00",
      cooldownMinutes: 60,
      action: { type: "cool", targetTemp: 23, mode: "cool", fan: "auto" },
    },
  },
  {
    id: "tpl-adaptive-bed",
    name: "Adaptive bedtime",
    description: "Reach a comfort temperature by a chosen ready time.",
    triggerType: "adaptive_comfort",
    toneBg: "bg-yellow-light",
    config: {
      readyTime: "22:30",
      earliestStart: "20:00",
      latestStart: "22:00",
      fallbackStart: "21:30",
      bufferMinutes: 10,
      autoOffMinutes: 120,
      days: [0, 1, 2, 3, 4, 5, 6],
      action: { type: "cool", targetTemp: 22, mode: "cool", fan: "quiet" },
    },
  },
  {
    id: "tpl-heatwave",
    name: "Hot weather preparation",
    description: "Suggest pre-cooling when tomorrow looks very hot.",
    triggerType: "weather_suggest",
    toneBg: "bg-sky-light",
    config: {
      forecastMaxC: 35,
      cooldownMinutes: 720,
      action: { type: "suggest_preset", presetId: "cool-house" },
    },
  },
  {
    id: "tpl-natural",
    name: "Natural cooling notifications",
    description: "Suggest opening windows when outside is cooler.",
    triggerType: "natural_cooling",
    toneBg: "bg-mint-light",
    config: {
      outdoorDeltaC: 3,
      cooldownMinutes: 180,
      action: { type: "notify" },
    },
  },
  {
    id: "tpl-long-run",
    name: "Long-running AC alert",
    description: "Notify when a unit has been powered on for hours.",
    triggerType: "long_running",
    toneBg: "bg-mint-light",
    config: {
      poweredOnHours: 4,
      cooldownMinutes: 240,
      action: { type: "notify" },
    },
  },
];
