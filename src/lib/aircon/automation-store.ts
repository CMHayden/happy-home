import { and, desc, eq } from "drizzle-orm";
import {
  AUTOMATION_PRIORITY,
  AUTOMATION_TRIGGER_TYPES,
  type AutomationConfig,
  type AutomationTriggerType,
  type ClimateAutomationRecord,
} from "@/lib/aircon/automation-types";
import { formatAutomationSummary } from "@/lib/aircon/automation-logic";
import { getAirconUnitConfigs } from "@/lib/aircon/config";
import { db } from "@/lib/db/client";
import {
  climateAutomationExecutions,
  climateAutomations,
  climateAutomationState,
} from "@/lib/db/schema";

function nowIso() {
  return new Date().toISOString();
}

function parseConfig(json: string): AutomationConfig {
  try {
    const raw = JSON.parse(json) as AutomationConfig;
    return {
      ...raw,
      unitIds: Array.isArray(raw.unitIds) ? raw.unitIds : [],
      action: raw.action ?? { type: "notify" },
      hysteresisC: raw.hysteresisC ?? 1,
      cooldownMinutes: raw.cooldownMinutes ?? 60,
    };
  } catch {
    return { unitIds: [], action: { type: "notify" } };
  }
}

function mapRow(
  row: typeof climateAutomations.$inferSelect,
): ClimateAutomationRecord {
  const triggerType = AUTOMATION_TRIGGER_TYPES.includes(
    row.triggerType as AutomationTriggerType,
  )
    ? (row.triggerType as AutomationTriggerType)
    : "threshold";

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    triggerType,
    config: parseConfig(row.configJson),
    enabled: row.enabled === 1,
    priority: row.priority,
    lastEvaluatedAt: row.lastEvaluatedAt,
    lastTriggeredAt: row.lastTriggeredAt,
    lastResult: row.lastResult,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listClimateAutomations(): ClimateAutomationRecord[] {
  return db
    .select()
    .from(climateAutomations)
    .orderBy(desc(climateAutomations.updatedAt))
    .all()
    .map(mapRow);
}

export function getClimateAutomation(id: number) {
  const row = db
    .select()
    .from(climateAutomations)
    .where(eq(climateAutomations.id, id))
    .all()[0];
  return row ? mapRow(row) : null;
}

function defaultPriority(triggerType: AutomationTriggerType) {
  return AUTOMATION_PRIORITY[triggerType] ?? 50;
}

function validateConfig(
  triggerType: AutomationTriggerType,
  config: AutomationConfig,
) {
  if (!Array.isArray(config.unitIds) || config.unitIds.length === 0) {
    throw new Error("Select at least one room.");
  }
  const known = new Set(getAirconUnitConfigs().map((u) => u.id));
  for (const id of config.unitIds) {
    if (!known.has(id)) throw new Error(`Unknown room: ${id}`);
  }
  if (!config.action?.type) throw new Error("Action is required.");

  if (triggerType === "threshold") {
    if (config.comparator !== "above" && config.comparator !== "below") {
      throw new Error("Threshold comparator required.");
    }
    if (config.thresholdC == null || !Number.isFinite(config.thresholdC)) {
      throw new Error("Temperature threshold required.");
    }
    if (
      (config.action.type === "cool" || config.action.type === "heat") &&
      config.action.targetTemp == null
    ) {
      throw new Error("Target temperature required for cooling/heating.");
    }
  }

  if (triggerType === "adaptive_comfort") {
    if (!config.readyTime || !config.earliestStart || !config.latestStart) {
      throw new Error("Ready time and start window are required.");
    }
    if (config.action.targetTemp == null) {
      throw new Error("Desired temperature required.");
    }
  }

  if (
    (triggerType === "weather_suggest" || triggerType === "weather_auto") &&
    (config.forecastMaxC == null || !Number.isFinite(config.forecastMaxC))
  ) {
    throw new Error("Forecast threshold required.");
  }

  if (
    triggerType === "long_running" &&
    (config.poweredOnHours == null || config.poweredOnHours <= 0)
  ) {
    throw new Error("Powered-on hours required.");
  }
}

export function createClimateAutomation(input: {
  name: string;
  description?: string;
  triggerType: AutomationTriggerType;
  config: AutomationConfig;
  enabled?: boolean;
  priority?: number;
}): ClimateAutomationRecord {
  const name = input.name.trim();
  if (!name) throw new Error("Name is required.");
  if (!AUTOMATION_TRIGGER_TYPES.includes(input.triggerType)) {
    throw new Error("Invalid trigger type.");
  }
  validateConfig(input.triggerType, input.config);

  const now = nowIso();
  const result = db
    .insert(climateAutomations)
    .values({
      name,
      description: (input.description ?? "").trim(),
      triggerType: input.triggerType,
      configJson: JSON.stringify(input.config),
      enabled: input.enabled ? 1 : 0,
      priority: input.priority ?? defaultPriority(input.triggerType),
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const id = Number(result.lastInsertRowid);
  // Seed armed state per unit
  for (const unitId of input.config.unitIds) {
    upsertAutomationState(id, unitId, { armed: true });
  }

  return getClimateAutomation(id)!;
}

export function updateClimateAutomation(
  id: number,
  input: {
    name?: string;
    description?: string;
    triggerType?: AutomationTriggerType;
    config?: AutomationConfig;
    enabled?: boolean;
    priority?: number;
  },
): ClimateAutomationRecord {
  const existing = getClimateAutomation(id);
  if (!existing) throw new Error("Automation not found.");

  const triggerType = input.triggerType ?? existing.triggerType;
  const config = input.config ?? existing.config;
  if (input.config || input.triggerType) {
    validateConfig(triggerType, config);
  }

  const now = nowIso();
  db.update(climateAutomations)
    .set({
      name: input.name?.trim() ?? existing.name,
      description:
        input.description !== undefined
          ? input.description.trim()
          : existing.description,
      triggerType,
      configJson: JSON.stringify(config),
      enabled:
        input.enabled !== undefined
          ? input.enabled
            ? 1
            : 0
          : existing.enabled
            ? 1
            : 0,
      priority: input.priority ?? existing.priority,
      updatedAt: now,
    })
    .where(eq(climateAutomations.id, id))
    .run();

  if (input.config?.unitIds) {
    for (const unitId of input.config.unitIds) {
      const state = getAutomationState(id, unitId);
      if (!state) upsertAutomationState(id, unitId, { armed: true });
    }
  }

  return getClimateAutomation(id)!;
}

export function setAutomationEnabled(id: number, enabled: boolean) {
  const existing = getClimateAutomation(id);
  if (!existing) throw new Error("Automation not found.");
  db.update(climateAutomations)
    .set({ enabled: enabled ? 1 : 0, updatedAt: nowIso() })
    .where(eq(climateAutomations.id, id))
    .run();
  return getClimateAutomation(id)!;
}

export function deleteClimateAutomation(id: number) {
  db.delete(climateAutomationState)
    .where(eq(climateAutomationState.automationId, id))
    .run();
  db.delete(climateAutomationExecutions)
    .where(eq(climateAutomationExecutions.automationId, id))
    .run();
  db.delete(climateAutomations)
    .where(eq(climateAutomations.id, id))
    .run();
}

export function touchAutomationEvaluation(
  id: number,
  lastResult?: string | null,
  triggered = false,
) {
  const now = nowIso();
  const existing = getClimateAutomation(id);
  db.update(climateAutomations)
    .set({
      lastEvaluatedAt: now,
      lastTriggeredAt: triggered
        ? now
        : (existing?.lastTriggeredAt ?? null),
      lastResult:
        lastResult !== undefined
          ? lastResult
          : (existing?.lastResult ?? null),
      updatedAt: now,
    })
    .where(eq(climateAutomations.id, id))
    .run();
}

export function getAutomationState(automationId: number, unitId: string) {
  const row = db
    .select()
    .from(climateAutomationState)
    .where(
      and(
        eq(climateAutomationState.automationId, automationId),
        eq(climateAutomationState.unitId, unitId),
      ),
    )
    .all()[0];
  if (!row) return null;
  return {
    automationId: row.automationId,
    unitId: row.unitId,
    armed: row.armed === 1,
    lastFireAt: row.lastFireAt,
    plannedStartAt: row.plannedStartAt,
    committedStartAt: row.committedStartAt,
    metaJson: row.metaJson,
    updatedAt: row.updatedAt,
  };
}

export function upsertAutomationState(
  automationId: number,
  unitId: string,
  patch: {
    armed?: boolean;
    lastFireAt?: string | null;
    plannedStartAt?: string | null;
    committedStartAt?: string | null;
    metaJson?: string | null;
  },
) {
  const existing = getAutomationState(automationId, unitId);
  const now = nowIso();
  if (!existing) {
    db.insert(climateAutomationState)
      .values({
        automationId,
        unitId,
        armed: patch.armed === false ? 0 : 1,
        lastFireAt: patch.lastFireAt ?? null,
        plannedStartAt: patch.plannedStartAt ?? null,
        committedStartAt: patch.committedStartAt ?? null,
        metaJson: patch.metaJson ?? null,
        updatedAt: now,
      })
      .run();
    return getAutomationState(automationId, unitId)!;
  }

  db.update(climateAutomationState)
    .set({
      armed:
        patch.armed === undefined
          ? existing.armed
            ? 1
            : 0
          : patch.armed
            ? 1
            : 0,
      lastFireAt:
        patch.lastFireAt === undefined ? existing.lastFireAt : patch.lastFireAt,
      plannedStartAt:
        patch.plannedStartAt === undefined
          ? existing.plannedStartAt
          : patch.plannedStartAt,
      committedStartAt:
        patch.committedStartAt === undefined
          ? existing.committedStartAt
          : patch.committedStartAt,
      metaJson:
        patch.metaJson === undefined ? existing.metaJson : patch.metaJson,
      updatedAt: now,
    })
    .where(
      and(
        eq(climateAutomationState.automationId, automationId),
        eq(climateAutomationState.unitId, unitId),
      ),
    )
    .run();
  return getAutomationState(automationId, unitId)!;
}

export function upsertPendingAutomationExecution(input: {
  automationId: number;
  occurrenceKey: string;
  intendedAt: string;
  decision?: string;
}) {
  const existing = db
    .select()
    .from(climateAutomationExecutions)
    .where(eq(climateAutomationExecutions.occurrenceKey, input.occurrenceKey))
    .all()[0];
  if (existing) return existing;

  db.insert(climateAutomationExecutions)
    .values({
      automationId: input.automationId,
      occurrenceKey: input.occurrenceKey,
      intendedAt: input.intendedAt,
      status: "pending",
      decision: input.decision ?? null,
    })
    .run();

  return db
    .select()
    .from(climateAutomationExecutions)
    .where(eq(climateAutomationExecutions.occurrenceKey, input.occurrenceKey))
    .all()[0];
}

export function listRecentAutomationExecutions(limit = 40) {
  return db
    .select()
    .from(climateAutomationExecutions)
    .orderBy(desc(climateAutomationExecutions.intendedAt))
    .limit(limit)
    .all();
}

export function automationReadableSummary(record: ClimateAutomationRecord) {
  const roomNames = Object.fromEntries(
    getAirconUnitConfigs().map((u) => [u.id, u.name]),
  );
  return formatAutomationSummary({
    triggerType: record.triggerType,
    config: record.config,
    roomNames,
  });
}

export type AutomationDashboardRow = {
  automation: ClimateAutomationRecord;
  summary: string;
  states: ReturnType<typeof getAutomationState>[];
  nextPlanned: string | null;
  statusLabel: string;
  estimateMinutes: number | null;
  confidence: string | null;
  estimateExplanation: string | null;
};

export function getAutomationDashboard() {
  const automations = listClimateAutomations();
  const recent = listRecentAutomationExecutions(30);
  const rows: AutomationDashboardRow[] = automations.map((automation) => {
    const states = automation.config.unitIds.map((unitId) =>
      getAutomationState(automation.id, unitId),
    );
    const nextPlanned =
      states
        .map((s) => s?.plannedStartAt ?? s?.committedStartAt)
        .filter((v): v is string => Boolean(v))
        .sort()[0] ?? null;

    let statusLabel = automation.enabled ? "Idle" : "Disabled";
    if (automation.lastResult) statusLabel = automation.lastResult;
    if (!automation.enabled) statusLabel = "Disabled";

    let estimateMinutes: number | null = null;
    let confidence: string | null = null;
    let estimateExplanation: string | null = null;
    for (const state of states) {
      if (!state?.metaJson) continue;
      try {
        const meta = JSON.parse(state.metaJson) as {
          estimate?: {
            midMinutes?: number;
            confidence?: string;
            comparableSessions?: number;
          };
          reason?: string;
        };
        if (meta.estimate?.midMinutes != null && meta.estimate.midMinutes > 0) {
          estimateMinutes = meta.estimate.midMinutes;
          confidence = meta.estimate.confidence ?? null;
          estimateExplanation = `Based on previous cooling sessions, Happy House expects approximately ${meta.estimate.midMinutes} minutes${
            meta.estimate.confidence
              ? ` (${meta.estimate.confidence} confidence from ${meta.estimate.comparableSessions ?? "?"} sessions)`
              : ""
          }.`;
          break;
        }
      } catch {
        // ignore
      }
    }

    return {
      automation,
      summary: automationReadableSummary(automation),
      states,
      nextPlanned,
      statusLabel,
      estimateMinutes,
      confidence,
      estimateExplanation,
    };
  });

  return { automations: rows, recent };
}
