"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useMemo, useState } from "react";
import { metaLabel, pressable } from "@/components/ui/card-styles";
import {
  buildCapabilities,
  HORIZONTAL_AIRFLOW_OPTIONS,
  VERTICAL_AIRFLOW_OPTIONS,
  isSupported,
} from "@/lib/aircon/capabilities";
import { getClimateTheme } from "@/lib/aircon/theme";
import type { AirconUnitStatus } from "@/lib/aircon/types";

type ClimateAdvancedControlsProps = {
  unit: AirconUnitStatus;
  pending?: boolean;
  onVertical: (windUd: number) => void;
  onHorizontal: (windLr: number) => void;
  onThreeD: (enabled: boolean) => void;
  onCancelSelfClean: () => void;
};

export function ClimateAdvancedControls({
  unit,
  pending,
  onVertical,
  onHorizontal,
  onThreeD,
  onCancelSelfClean,
}: ClimateAdvancedControlsProps) {
  const [open, setOpen] = useState(false);
  const caps = useMemo(
    () =>
      buildCapabilities({
        modelNo: unit.modelNo ?? 0,
        modelNoRaw: unit.modelNoRaw ?? 0,
        seenHorizontalPosition: unit.windLr > 0,
      }),
    [unit.modelNo, unit.modelNoRaw, unit.windLr],
  );
  const theme = getClimateTheme(unit);
  const disabled = pending || !unit.online;
  const showAirflow =
    isSupported(caps.verticalAirflow) ||
    isSupported(caps.horizontalAirflow) ||
    isSupported(caps.threeDAuto);
  const showMaintenance =
    isSupported(caps.selfCleanStatus) && unit.selfCleanActive;

  if (!showAirflow && !showMaintenance) {
    return null;
  }

  return (
    <div className="mt-4 rounded-lg border-2 border-border bg-surface/70">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className={metaLabel}>Advanced controls</span>
        {open ? (
          <ChevronUp className="size-4 text-muted" />
        ) : (
          <ChevronDown className="size-4 text-muted" />
        )}
      </button>

      {open ? (
        <div className="border-t-2 border-border/20 px-3 pb-3 pt-2">
          {showAirflow ? (
            <section className="flex flex-col gap-3">
              <p className="text-[0.65rem] font-extrabold tracking-wide text-muted uppercase">
                Airflow
              </p>

              {isSupported(caps.threeDAuto) ? (
                <div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onThreeD(!unit.entrust)}
                    className={`min-h-11 rounded-md border-2 border-border px-3 py-2 text-sm font-semibold disabled:opacity-60 ${pressable} ${
                      unit.entrust ? "bg-lavender" : "bg-surface"
                    }`}
                  >
                    3D Auto {unit.entrust ? "on" : "off"}
                  </button>
                  <p className="mt-1 text-xs font-semibold text-muted">
                    Hands vertical and horizontal vanes to the unit. Manual
                    airflow is disabled while active.
                  </p>
                </div>
              ) : null}

              {isSupported(caps.verticalAirflow) ? (
                <div className={unit.entrust ? "opacity-50" : ""}>
                  <p className="text-xs font-extrabold tracking-wide uppercase">
                    Vertical
                  </p>
                  <AirflowSvg
                    axis="vertical"
                    value={unit.windUd}
                    accent={theme.accentCssVar}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {VERTICAL_AIRFLOW_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled || unit.entrust}
                        aria-label={option.label}
                        onClick={() => onVertical(option.value)}
                        className={`min-h-10 rounded-md border-2 border-border px-2.5 text-xs font-semibold disabled:opacity-60 ${pressable} ${
                          unit.windUd === option.value
                            ? theme.selectedBg
                            : "bg-surface"
                        }`}
                      >
                        {option.short}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {isSupported(caps.horizontalAirflow) ? (
                <div className={unit.entrust ? "opacity-50" : ""}>
                  <p className="text-xs font-extrabold tracking-wide uppercase">
                    Horizontal
                  </p>
                  <AirflowSvg
                    axis="horizontal"
                    value={unit.windLr}
                    accent={theme.accentCssVar}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {HORIZONTAL_AIRFLOW_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled || unit.entrust}
                        aria-label={option.label}
                        onClick={() => onHorizontal(option.value)}
                        className={`min-h-10 rounded-md border-2 border-border px-2.5 text-xs font-semibold disabled:opacity-60 ${pressable} ${
                          unit.windLr === option.value
                            ? theme.selectedBg
                            : "bg-surface"
                        }`}
                      >
                        {option.short}
                      </button>
                    ))}
                  </div>
                </div>
              ) : caps.horizontalAirflow === "unknown" ? (
                <p className="text-xs font-semibold text-muted">
                  Horizontal airflow support is unknown on this model signature.
                </p>
              ) : null}
            </section>
          ) : null}

          {showMaintenance ? (
            <section className="mt-4 flex flex-col gap-2">
              <p className="text-[0.65rem] font-extrabold tracking-wide text-muted uppercase">
                Maintenance
              </p>
              <div className="rounded-md border-2 border-border bg-warning px-3 py-2">
                <p className="text-sm font-semibold text-ink">
                  Self Clean appears active on this unit.
                </p>
                <p className="mt-1 text-xs font-semibold text-ink/70">
                  This cycle is started from the IR remote, not Happy House.
                  Cancel is best-effort via the verified reset flag.
                </p>
                {isSupported(caps.selfCleanCancel) ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Try to cancel the Self Clean cycle? Normal heating/cooling may resume only if the unit accepts the reset.",
                        )
                      ) {
                        onCancelSelfClean();
                      }
                    }}
                    className={`mt-2 rounded-md border-2 border-border bg-surface px-3 py-2 text-xs font-extrabold uppercase ${pressable}`}
                  >
                    Cancel cycle
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function AirflowSvg({
  axis,
  value,
  accent,
}: {
  axis: "vertical" | "horizontal";
  value: number;
  accent: string;
}) {
  if (axis === "vertical") {
    const y = value === 0 ? 18 : 6 + (value - 1) * 8;
    return (
      <svg viewBox="0 0 80 40" className="mt-2 h-10 w-28" aria-hidden>
        <rect
          x="8"
          y="8"
          width="28"
          height="24"
          rx="4"
          fill="var(--color-surface)"
          stroke="var(--color-border)"
          strokeWidth="2"
        />
        <line
          x1="40"
          y1={y}
          x2="72"
          y2={y}
          stroke={accent}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {value === 0 ? (
          <>
            <line x1="40" y1="10" x2="68" y2="16" stroke={accent} strokeWidth="2" opacity="0.5" />
            <line x1="40" y1="26" x2="68" y2="20" stroke={accent} strokeWidth="2" opacity="0.5" />
          </>
        ) : null}
      </svg>
    );
  }

  const x = value === 0 ? 40 : 16 + Math.min(6, value) * 8;
  return (
    <svg viewBox="0 0 80 40" className="mt-2 h-10 w-28" aria-hidden>
      <rect
        x="26"
        y="6"
        width="28"
        height="20"
        rx="4"
        fill="var(--color-surface)"
        stroke="var(--color-border)"
        strokeWidth="2"
      />
      <line
        x1={x}
        y1="28"
        x2={x}
        y2="36"
        stroke={accent}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
