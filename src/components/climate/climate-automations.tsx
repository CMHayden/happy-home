"use client";

import {
  Bed,
  CloudSun,
  Leaf,
  Moon,
  Plus,
  Thermometer,
  Timer,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import {
  AUTOMATION_TEMPLATES,
  type AutomationConfig,
  type AutomationTriggerType,
  type ClimateAutomationRecord,
} from "@/lib/aircon/automation-types";
import { formatAutomationSummary } from "@/lib/aircon/automation-logic";
import type { AirconUnitStatus } from "@/lib/aircon/types";

export type AutomationDashboardView = {
  automations: {
    automation: ClimateAutomationRecord;
    summary: string;
    nextPlanned: string | null;
    statusLabel: string;
    estimateMinutes: number | null;
    confidence: string | null;
    estimateExplanation: string | null;
  }[];
  recent: {
    id: number;
    automationId: number;
    intendedAt: string;
    status: string;
    decision: string | null;
    skipReason: string | null;
    lastError: string | null;
    resultsJson: string | null;
  }[];
};

type Props = {
  units: AirconUnitStatus[];
  dashboard: AutomationDashboardView;
  pending: boolean;
  onSave: (input: {
    id?: number;
    name: string;
    description?: string;
    triggerType: AutomationTriggerType;
    config: AutomationConfig;
    enabled?: boolean;
  }) => void;
  onToggle: (id: number, enabled: boolean) => void;
  onDelete: (id: number) => void;
  onDryRun: (id: number) => void;
  dryRunMessage?: string | null;
};

const TONE: Record<AutomationTriggerType, string> = {
  threshold: "bg-lavender-light",
  adaptive_comfort: "bg-yellow-light",
  weather_suggest: "bg-sky-light",
  weather_auto: "bg-sky-light",
  natural_cooling: "bg-mint-light",
  long_running: "bg-mint-light",
};

function TriggerIcon({ type }: { type: AutomationTriggerType }) {
  const cls = "size-4 text-ink";
  switch (type) {
    case "adaptive_comfort":
      return <Moon className={cls} strokeWidth={2.5} />;
    case "weather_suggest":
    case "weather_auto":
      return <CloudSun className={cls} strokeWidth={2.5} />;
    case "natural_cooling":
      return <Leaf className={cls} strokeWidth={2.5} />;
    case "long_running":
      return <Zap className={cls} strokeWidth={2.5} />;
    default:
      return <Thermometer className={cls} strokeWidth={2.5} />;
  }
}

function formatWhen(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleString("en-AU", {
    timeZone: "Australia/Perth",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function ClimateAutomationsPanel({
  units,
  dashboard,
  pending,
  onSave,
  onToggle,
  onDelete,
  onDryRun,
  dryRunMessage,
}: Props) {
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editing, setEditing] = useState<ClimateAutomationRecord | null>(null);
  const [templateSeed, setTemplateSeed] = useState<
    (typeof AUTOMATION_TEMPLATES)[number] | null
  >(null);

  const adaptive = useMemo(
    () =>
      dashboard.automations.filter(
        (row) => row.automation.triggerType === "adaptive_comfort",
      ),
    [dashboard.automations],
  );

  return (
    <div className="flex flex-col gap-4">
      {adaptive.map((row) => (
        <AdaptiveComfortCard
          key={row.automation.id}
          row={row}
          units={units}
          pending={pending}
          onToggle={onToggle}
        />
      ))}

      <div className="flex items-center justify-between gap-2">
        <div>
          <p className={metaLabel}>Rules</p>
          <h2 className={`${sectionHeading} text-sm`}>Automations</h2>
        </div>
        <button
          type="button"
          className={`${pressable} rounded-md border-2 border-border bg-lavender px-3 py-1.5 text-xs font-extrabold uppercase`}
          disabled={pending}
          onClick={() => {
            setEditing(null);
            setBuilderOpen(true);
          }}
        >
          <span className="inline-flex items-center gap-1">
            <Plus className="size-3.5" strokeWidth={2.5} /> New
          </span>
        </button>
      </div>

      <p className="text-xs font-semibold text-muted">
        Rules stay off until you enable them. Manual controls and schedules
        always win.
      </p>

      {dashboard.automations.length === 0 ? (
        <div className={`${chunkyCard} bg-surface-muted p-4`}>
          <p className="text-sm font-semibold text-ink">No automations yet</p>
          <p className="mt-1 text-xs text-muted">
            Start from a template or build a threshold rule.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {dashboard.automations.map((row) => {
            const a = row.automation;
            const tone = a.enabled
              ? TONE[a.triggerType]
              : "bg-surface-muted";
            const failed = a.lastResult?.toLowerCase().includes("fail");
            return (
              <article
                key={a.id}
                className={`${chunkyCard} ${failed ? "bg-danger-light" : tone} p-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <TriggerIcon type={a.triggerType} />
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-extrabold text-ink">
                        {a.name}
                      </h3>
                      <p className="mt-0.5 text-[0.7rem] font-semibold text-muted">
                        {row.summary}
                      </p>
                    </div>
                  </div>
                  <label className="flex shrink-0 items-center gap-1.5 text-[0.65rem] font-extrabold uppercase">
                    <input
                      type="checkbox"
                      checked={a.enabled}
                      disabled={pending}
                      onChange={(e) => onToggle(a.id, e.target.checked)}
                    />
                    On
                  </label>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[0.65rem] font-semibold text-ink">
                  <span className="rounded border border-border bg-surface/70 px-1.5 py-0.5">
                    {row.statusLabel}
                  </span>
                  {row.nextPlanned ? (
                    <span className="rounded border border-border bg-yellow-light px-1.5 py-0.5">
                      Next {formatWhen(row.nextPlanned)}
                    </span>
                  ) : null}
                  {a.lastTriggeredAt ? (
                    <span className="rounded border border-border bg-surface/70 px-1.5 py-0.5">
                      Last {formatWhen(a.lastTriggeredAt)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={`${pressable} rounded border-2 border-border bg-surface px-2 py-1 text-[0.65rem] font-extrabold uppercase`}
                    disabled={pending}
                    onClick={() => onDryRun(a.id)}
                  >
                    Dry-run
                  </button>
                  <button
                    type="button"
                    className={`${pressable} rounded border-2 border-border bg-surface px-2 py-1 text-[0.65rem] font-extrabold uppercase`}
                    disabled={pending}
                    onClick={() => {
                      setEditing(a);
                      setBuilderOpen(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={`${pressable} rounded border-2 border-border bg-surface px-2 py-1 text-[0.65rem] font-extrabold uppercase text-danger-dark`}
                    disabled={pending}
                    onClick={() => onDelete(a.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {dryRunMessage ? (
        <p className={`${chunkyCard} bg-sky-light p-3 text-xs font-semibold text-ink`}>
          {dryRunMessage}
        </p>
      ) : null}

      <TemplatesRow
        units={units}
        pending={pending}
        onPick={(tpl) => {
          setEditing(null);
          setTemplateSeed(tpl);
          setBuilderOpen(true);
        }}
      />

      <ActivityList dashboard={dashboard} />

      {builderOpen ? (
        <AutomationBuilder
          units={units}
          editing={editing}
          templateSeed={templateSeed}
          pending={pending}
          onClose={() => {
            setBuilderOpen(false);
            setEditing(null);
            setTemplateSeed(null);
          }}
          onSave={(input) => {
            onSave(input);
            setBuilderOpen(false);
            setEditing(null);
            setTemplateSeed(null);
          }}
        />
      ) : null}
    </div>
  );
}

function AdaptiveComfortCard({
  row,
  units,
  pending,
  onToggle,
}: {
  row: AutomationDashboardView["automations"][number];
  units: AirconUnitStatus[];
  pending: boolean;
  onToggle: (id: number, enabled: boolean) => void;
}) {
  const a = row.automation;
  const unit = units.find((u) => a.config.unitIds.includes(u.id));

  return (
    <article className={`${chunkyCard} bg-lavender-light p-4`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className={metaLabel}>Adaptive comfort</p>
          <h2 className={`${sectionHeading} text-base`}>{a.name}</h2>
        </div>
        <label className="flex items-center gap-1.5 text-[0.65rem] font-extrabold uppercase">
          <input
            type="checkbox"
            checked={a.enabled}
            disabled={pending}
            onChange={(e) => onToggle(a.id, e.target.checked)}
          />
          On
        </label>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
        <div className="rounded-md border-2 border-border bg-lavender p-2">
          <p className="text-[0.6rem] font-extrabold uppercase tracking-wide">
            Target
          </p>
          <p className="text-sm font-extrabold">
            {a.config.action.targetTemp}°C · {unit?.name ?? "Room"}
          </p>
        </div>
        <div className="rounded-md border-2 border-border bg-yellow-light p-2">
          <p className="text-[0.6rem] font-extrabold uppercase tracking-wide">
            Ready by
          </p>
          <p className="text-sm font-extrabold">{a.config.readyTime}</p>
        </div>
        <div className="rounded-md border-2 border-border bg-surface p-2">
          <p className="text-[0.6rem] font-extrabold uppercase tracking-wide">
            Predicted start
          </p>
          <p className="text-sm font-extrabold">
            {formatWhen(row.nextPlanned) ?? "—"}
          </p>
        </div>
        <div
          className={`rounded-md border-2 border-border p-2 ${
            a.enabled ? "bg-mint-light" : "bg-surface-muted"
          }`}
        >
          <p className="text-[0.6rem] font-extrabold uppercase tracking-wide">
            Status
          </p>
          <p className="text-sm font-extrabold">{row.statusLabel}</p>
        </div>
      </div>
      {row.estimateExplanation ? (
        <p className="mt-3 text-xs font-semibold text-ink">
          {row.estimateExplanation}
        </p>
      ) : (
        <p className="mt-3 text-xs font-semibold text-muted">
          Prediction appears once enough cooling history exists for this room.
          Configure a fallback start time if needed.
        </p>
      )}
    </article>
  );
}

function TemplatesRow({
  units,
  pending,
  onPick,
}: {
  units: AirconUnitStatus[];
  pending: boolean;
  onPick: (tpl: (typeof AUTOMATION_TEMPLATES)[number]) => void;
}) {
  void units;
  return (
    <div>
      <p className={`${metaLabel} mb-2`}>Templates</p>
      <div className="flex flex-col gap-2">
        {AUTOMATION_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            disabled={pending}
            onClick={() => onPick(tpl)}
            className={`${pressable} ${tpl.toneBg} w-full rounded-lg border-2 border-border p-3 text-left`}
          >
            <p className="text-[0.7rem] font-extrabold text-ink">{tpl.name}</p>
            <p className="mt-0.5 text-[0.65rem] font-semibold text-muted">
              {tpl.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

function ActivityList({ dashboard }: { dashboard: AutomationDashboardView }) {
  const nameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const row of dashboard.automations) {
      map.set(row.automation.id, row.automation.name);
    }
    return map;
  }, [dashboard.automations]);

  if (dashboard.recent.length === 0) return null;

  return (
    <div>
      <p className={`${metaLabel} mb-2`}>Recent activity</p>
      <ul className="flex flex-col gap-2">
        {dashboard.recent.slice(0, 12).map((row) => {
          const name = nameById.get(row.automationId) ?? "Automation";
          const when = formatWhen(row.intendedAt);
          const detail =
            row.skipReason ||
            row.lastError ||
            row.decision ||
            row.status;
          return (
            <li
              key={row.id}
              className={`${chunkyCard} bg-surface p-2.5 text-[0.7rem] font-semibold text-ink`}
            >
              <span className="font-extrabold">{when}</span>
              {" — "}
              {name}: {detail}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AutomationBuilder({
  units,
  editing,
  templateSeed,
  pending,
  onClose,
  onSave,
}: {
  units: AirconUnitStatus[];
  editing: ClimateAutomationRecord | null;
  templateSeed: (typeof AUTOMATION_TEMPLATES)[number] | null;
  pending: boolean;
  onClose: () => void;
  onSave: (input: {
    id?: number;
    name: string;
    description?: string;
    triggerType: AutomationTriggerType;
    config: AutomationConfig;
    enabled?: boolean;
  }) => void;
}) {
  const seed = editing ? null : templateSeed;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(
    editing?.name ?? seed?.name ?? "New automation",
  );
  const [description, setDescription] = useState(
    editing?.description ?? seed?.description ?? "",
  );
  const [triggerType, setTriggerType] = useState<AutomationTriggerType>(
    editing?.triggerType ?? seed?.triggerType ?? "threshold",
  );
  const [unitIds, setUnitIds] = useState<string[]>(
    editing?.config.unitIds ??
      (units[0] ? [units[0].id] : []),
  );
  const [comparator, setComparator] = useState<"above" | "below">(
    editing?.config.comparator ?? seed?.config.comparator ?? "above",
  );
  const [thresholdC, setThresholdC] = useState(
    editing?.config.thresholdC ?? seed?.config.thresholdC ?? 28,
  );
  const [hysteresisC, setHysteresisC] = useState(
    editing?.config.hysteresisC ?? 1,
  );
  const [targetTemp, setTargetTemp] = useState(
    editing?.config.action.targetTemp ??
      seed?.config.action.targetTemp ??
      24,
  );
  const [fan, setFan] = useState<
    "auto" | "quiet" | "low" | "medium" | "high"
  >(editing?.config.action.fan ?? seed?.config.action.fan ?? "auto");
  const [mode, setMode] = useState<"cool" | "heat" | "auto" | "fan" | "dry">(
    editing?.config.action.mode ?? seed?.config.action.mode ?? "cool",
  );
  const [actionType, setActionType] = useState(
    editing?.config.action.type ?? seed?.config.action.type ?? "cool",
  );
  const [days, setDays] = useState<number[]>(
    editing?.config.days ?? seed?.config.days ?? [0, 1, 2, 3, 4, 5, 6],
  );
  const [timeStart, setTimeStart] = useState(
    editing?.config.timeStart ?? seed?.config.timeStart ?? "",
  );
  const [timeEnd, setTimeEnd] = useState(
    editing?.config.timeEnd ?? seed?.config.timeEnd ?? "",
  );
  const [cooldownMinutes, setCooldownMinutes] = useState(
    editing?.config.cooldownMinutes ?? seed?.config.cooldownMinutes ?? 60,
  );
  const [readyTime, setReadyTime] = useState(
    editing?.config.readyTime ?? seed?.config.readyTime ?? "22:30",
  );
  const [earliestStart, setEarliestStart] = useState(
    editing?.config.earliestStart ?? seed?.config.earliestStart ?? "20:00",
  );
  const [latestStart, setLatestStart] = useState(
    editing?.config.latestStart ?? seed?.config.latestStart ?? "22:00",
  );
  const [fallbackStart, setFallbackStart] = useState(
    editing?.config.fallbackStart ?? seed?.config.fallbackStart ?? "21:30",
  );
  const [forecastMaxC, setForecastMaxC] = useState(
    editing?.config.forecastMaxC ?? seed?.config.forecastMaxC ?? 35,
  );
  const [outdoorDeltaC, setOutdoorDeltaC] = useState(
    editing?.config.outdoorDeltaC ?? seed?.config.outdoorDeltaC ?? 3,
  );
  const [poweredOnHours, setPoweredOnHours] = useState(
    editing?.config.poweredOnHours ?? seed?.config.poweredOnHours ?? 4,
  );

  const config: AutomationConfig = {
    unitIds,
    days,
    timeStart: timeStart || null,
    timeEnd: timeEnd || null,
    cooldownMinutes,
    hysteresisC,
    comparator,
    thresholdC,
    readyTime,
    earliestStart,
    latestStart,
    fallbackStart: fallbackStart || null,
    forecastMaxC,
    outdoorDeltaC,
    poweredOnHours,
    bufferMinutes: 10,
    action: {
      type: actionType as AutomationConfig["action"]["type"],
      targetTemp,
      mode: mode as "cool" | "heat" | "auto" | "fan" | "dry",
      fan: fan as "auto" | "quiet" | "low" | "medium" | "high",
      presetId:
        actionType === "suggest_preset" || actionType === "preset"
          ? "cool-house"
          : null,
    },
  };

  const summary = formatAutomationSummary({
    triggerType,
    config,
    roomNames: Object.fromEntries(units.map((u) => [u.id, u.name])),
  });

  const steps = [
    "Trigger",
    "Rooms",
    "Conditions",
    "Action",
    "Timing",
    "Review",
  ];

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end sm:items-center sm:justify-center">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-ink/40"
        onClick={onClose}
      />
      <div
        className={`${chunkyCard} relative mx-auto flex max-h-[min(92dvh,calc(100dvh-1rem))] w-full max-w-md flex-col overflow-hidden rounded-t-xl bg-surface sm:rounded-xl`}
      >
        <div className="shrink-0 border-b-2 border-border/20 px-4 pb-2 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className={`${sectionHeading} text-sm`}>
              {editing ? "Edit automation" : "New automation"}
            </h3>
            <button
              type="button"
              className="text-xs font-extrabold uppercase text-muted"
              onClick={onClose}
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-[0.65rem] font-semibold text-muted">
            Step {step + 1}/{steps.length}: {steps[step]}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">

        {step === 0 ? (
          <div className="mt-3 flex flex-col gap-2">
            <label className="text-xs font-bold">
              Name
              <input
                className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="text-xs font-bold">
              Trigger
              <select
                className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                value={triggerType}
                onChange={(e) =>
                  setTriggerType(e.target.value as AutomationTriggerType)
                }
              >
                <option value="threshold">Temperature threshold</option>
                <option value="adaptive_comfort">Adaptive bedtime</option>
                <option value="weather_suggest">Hot weather suggestion</option>
                <option value="weather_auto">
                  Hot weather automatic (opt-in)
                </option>
                <option value="natural_cooling">Natural cooling notify</option>
                <option value="long_running">Long-running AC alert</option>
              </select>
            </label>
            <label className="text-xs font-bold">
              Description
              <textarea
                className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="mt-3 flex flex-col gap-2">
            {units.map((unit) => (
              <label
                key={unit.id}
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <input
                  type="checkbox"
                  checked={unitIds.includes(unit.id)}
                  onChange={(e) => {
                    setUnitIds((prev) =>
                      e.target.checked
                        ? [...prev, unit.id]
                        : prev.filter((id) => id !== unit.id),
                    );
                  }}
                />
                <Bed className="size-3.5" /> {unit.name}
              </label>
            ))}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold">
            {triggerType === "threshold" ? (
              <>
                <label>
                  When
                  <select
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={comparator}
                    onChange={(e) =>
                      setComparator(e.target.value as "above" | "below")
                    }
                  >
                    <option value="above">Above</option>
                    <option value="below">Below</option>
                  </select>
                </label>
                <label>
                  Threshold °C
                  <input
                    type="number"
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={thresholdC}
                    onChange={(e) => setThresholdC(Number(e.target.value))}
                  />
                </label>
                <label>
                  Hysteresis °C
                  <input
                    type="number"
                    step="0.5"
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={hysteresisC}
                    onChange={(e) => setHysteresisC(Number(e.target.value))}
                  />
                </label>
              </>
            ) : null}
            {triggerType === "adaptive_comfort" ? (
              <>
                <label>
                  Ready time
                  <input
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={readyTime}
                    onChange={(e) => setReadyTime(e.target.value)}
                  />
                </label>
                <label>
                  Desired °C
                  <input
                    type="number"
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={targetTemp}
                    onChange={(e) => setTargetTemp(Number(e.target.value))}
                  />
                </label>
                <label>
                  Earliest start
                  <input
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={earliestStart}
                    onChange={(e) => setEarliestStart(e.target.value)}
                  />
                </label>
                <label>
                  Latest start
                  <input
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={latestStart}
                    onChange={(e) => setLatestStart(e.target.value)}
                  />
                </label>
                <label className="col-span-2">
                  Fallback start (if no history)
                  <input
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={fallbackStart ?? ""}
                    onChange={(e) => setFallbackStart(e.target.value)}
                  />
                </label>
              </>
            ) : null}
            {triggerType === "weather_suggest" ||
            triggerType === "weather_auto" ? (
              <label className="col-span-2">
                Tomorrow max ≥ °C
                <input
                  type="number"
                  className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                  value={forecastMaxC}
                  onChange={(e) => setForecastMaxC(Number(e.target.value))}
                />
              </label>
            ) : null}
            {triggerType === "natural_cooling" ? (
              <label className="col-span-2">
                Outdoor cooler by °C
                <input
                  type="number"
                  className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                  value={outdoorDeltaC}
                  onChange={(e) => setOutdoorDeltaC(Number(e.target.value))}
                />
              </label>
            ) : null}
            {triggerType === "long_running" ? (
              <label className="col-span-2">
                Powered-on hours
                <input
                  type="number"
                  className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                  value={poweredOnHours}
                  onChange={(e) => setPoweredOnHours(Number(e.target.value))}
                />
              </label>
            ) : null}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-bold">
            <label className="col-span-2">
              Action
              <select
                className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                value={actionType}
                onChange={(e) => setActionType(e.target.value as typeof actionType)}
              >
                <option value="cool">Cool</option>
                <option value="heat">Heat</option>
                <option value="off">Switch off</option>
                <option value="notify">Notify only</option>
                <option value="suggest_preset">Suggest preset</option>
              </select>
            </label>
            {(actionType === "cool" || actionType === "heat") && (
              <>
                <label>
                  Target °C
                  <input
                    type="number"
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={targetTemp}
                    onChange={(e) => setTargetTemp(Number(e.target.value))}
                  />
                </label>
                <label>
                  Fan
                  <select
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={fan}
                    onChange={(e) =>
                      setFan(
                        e.target.value as
                          | "auto"
                          | "quiet"
                          | "low"
                          | "medium"
                          | "high",
                      )
                    }
                  >
                    <option value="auto">Auto</option>
                    <option value="quiet">Quiet</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
                <label>
                  Mode
                  <select
                    className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                    value={mode}
                    onChange={(e) =>
                      setMode(
                        e.target.value as
                          | "cool"
                          | "heat"
                          | "auto"
                          | "fan"
                          | "dry",
                      )
                    }
                  >
                    <option value="cool">Cool</option>
                    <option value="heat">Heat</option>
                    <option value="auto">Auto</option>
                  </select>
                </label>
              </>
            )}
          </div>
        ) : null}

        {step === 4 ? (
          <div className="mt-3 flex flex-col gap-2 text-xs font-bold">
            <p>Days</p>
            <div className="flex flex-wrap gap-1">
              {["S", "M", "T", "W", "T", "F", "S"].map((label, day) => (
                <button
                  key={day}
                  type="button"
                  className={`size-8 rounded border-2 border-border ${
                    days.includes(day) ? "bg-lavender" : "bg-surface"
                  }`}
                  onClick={() =>
                    setDays((prev) =>
                      prev.includes(day)
                        ? prev.filter((d) => d !== day)
                        : [...prev, day].sort(),
                    )
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label>
                From
                <input
                  className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                  placeholder="08:00"
                  value={timeStart}
                  onChange={(e) => setTimeStart(e.target.value)}
                />
              </label>
              <label>
                To
                <input
                  className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                  placeholder="18:00"
                  value={timeEnd}
                  onChange={(e) => setTimeEnd(e.target.value)}
                />
              </label>
              <label className="col-span-2">
                Cooldown (minutes)
                <input
                  type="number"
                  className="mt-1 w-full rounded border-2 border-border px-2 py-1.5"
                  value={cooldownMinutes}
                  onChange={(e) => setCooldownMinutes(Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="mt-3 rounded-md border-2 border-border bg-lavender-light p-3 text-xs font-semibold text-ink">
            <p className="flex items-start gap-2">
              <Timer className="mt-0.5 size-3.5 shrink-0" />
              {summary}
            </p>
            <p className="mt-2 text-muted">
              Saved rules stay disabled until you turn them on.
            </p>
          </div>
        ) : null}
        </div>

        <div className="shrink-0 border-t-2 border-border/20 bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-between gap-2">
            <button
              type="button"
              className={`${pressable} rounded border-2 border-border px-3 py-1.5 text-xs font-extrabold uppercase`}
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Back
            </button>
            {step < steps.length - 1 ? (
              <button
                type="button"
                className={`${pressable} rounded border-2 border-border bg-lavender px-3 py-1.5 text-xs font-extrabold uppercase`}
                onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                disabled={pending || unitIds.length === 0 || !name.trim()}
                className={`${pressable} rounded border-2 border-border bg-mint px-3 py-1.5 text-xs font-extrabold uppercase`}
                onClick={() =>
                  onSave({
                    id: editing?.id,
                    name,
                    description,
                    triggerType,
                    config,
                    enabled: false,
                  })
                }
              >
                Save (disabled)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
