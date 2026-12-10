"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { ClimateAdvancedControls } from "@/components/climate/climate-advanced-controls";
import { ClimateFanSelector } from "@/components/climate/climate-fan-selector";
import { ClimateModeSelector } from "@/components/climate/climate-mode-selector";
import { ClimatePowerButton } from "@/components/climate/climate-power-button";
import { ClimateStatus } from "@/components/climate/climate-status";
import {
  ClimateTimerBadge,
  ClimateTimerControls,
} from "@/components/climate/climate-timer";
import { ClimateThermostat } from "@/components/climate/climate-thermostat";
import { chunkyCard, metaLabel } from "@/components/ui/card-styles";
import {
  formatClimateTemp,
  getClimateTheme,
  getRoomIcon,
  isClimateStale,
} from "@/lib/aircon/theme";
import type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
import type {
  AirconFanSpeed,
  AirconMode,
  AirconUnitStatus,
} from "@/lib/aircon/types";

type ClimateRoomCardProps = {
  unit: AirconUnitStatus;
  expanded: boolean;
  pending?: boolean;
  timer?: ClimateTimerRecord | null;
  onToggleExpand: () => void;
  onPower: (power: boolean) => void;
  onMode: (mode: AirconMode) => void;
  onFan: (fan: AirconFanSpeed) => void;
  onTemp: (temp: number) => void;
  onSetTimer?: (minutes: number) => void;
  onCancelTimer?: () => void;
  onVerticalAirflow?: (windUd: number) => void;
  onHorizontalAirflow?: (windLr: number) => void;
  onThreeDAuto?: (enabled: boolean) => void;
  onCancelSelfClean?: () => void;
};

export function ClimateRoomCard({
  unit,
  expanded,
  pending,
  timer = null,
  onToggleExpand,
  onPower,
  onMode,
  onFan,
  onTemp,
  onSetTimer,
  onCancelTimer,
  onVerticalAirflow,
  onHorizontalAirflow,
  onThreeDAuto,
  onCancelSelfClean,
}: ClimateRoomCardProps) {
  const theme = getClimateTheme(unit);
  const RoomIcon = getRoomIcon(unit.name);
  const stale = isClimateStale(unit.fetchedAt);
  const disabled = pending || !unit.online;

  return (
    <section className={`${chunkyCard} overflow-hidden ${theme.cardBg}`}>
      <div className="flex items-start gap-3 p-4">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <span className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-border bg-surface">
            <RoomIcon className="size-5 text-ink" strokeWidth={2.5} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm tracking-wide text-ink uppercase">
                {unit.name}
              </span>
              <ClimateTimerBadge active={timer} />
              {expanded ? (
                <ChevronUp className="size-4 text-muted" />
              ) : (
                <ChevronDown className="size-4 text-muted" />
              )}
            </span>
            <ClimateStatus unit={unit} className="mt-1" />
            {!expanded ? (
              <span className="mt-2 flex items-end justify-between gap-3">
                <span>
                  <span className="block font-display text-3xl leading-none tracking-wide text-ink">
                    {formatClimateTemp(unit.indoorTemp)}
                  </span>
                  <span className="mt-0.5 block text-[0.65rem] font-extrabold tracking-wide text-muted uppercase">
                    {stale && unit.fetchedAt ? "Stale reading" : "Inside"}
                  </span>
                </span>
                {unit.power && unit.online ? (
                  <span className="text-right text-xs font-extrabold tracking-wide text-ink/70 uppercase">
                    Target {formatClimateTemp(unit.targetTemp)}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        </button>
        <ClimatePowerButton
          unit={unit}
          pending={pending}
          onToggle={onPower}
          size="sm"
        />
      </div>

      {expanded ? (
        <div className="border-t-[3px] border-border/20 px-4 pb-4 pt-3">
          <ClimateThermostat
            unit={unit}
            disabled={disabled}
            onChange={onTemp}
          />

          <div className="mt-5">
            <p className={metaLabel}>Mode</p>
            <div className="mt-2">
              <ClimateModeSelector
                value={unit.mode}
                disabled={disabled}
                onChange={onMode}
              />
            </div>
          </div>

          <div className="mt-4">
            <p className={metaLabel}>Fan</p>
            <div className="mt-2">
              <ClimateFanSelector
                value={unit.fan}
                disabled={disabled}
                onChange={onFan}
              />
            </div>
          </div>

          {onSetTimer && onCancelTimer ? (
            <div className="mt-4">
              <ClimateTimerControls
                active={timer}
                pending={pending}
                onSet={onSetTimer}
                onCancel={onCancelTimer}
              />
            </div>
          ) : null}

          {onVerticalAirflow &&
          onHorizontalAirflow &&
          onThreeDAuto &&
          onCancelSelfClean ? (
            <ClimateAdvancedControls
              unit={unit}
              pending={pending}
              onVertical={onVerticalAirflow}
              onHorizontal={onHorizontalAirflow}
              onThreeD={onThreeDAuto}
              onCancelSelfClean={onCancelSelfClean}
            />
          ) : null}

          {unit.error && unit.online ? (
            <p className="mt-4 rounded-md border-2 border-border bg-danger-light px-3 py-2 text-sm font-semibold text-danger-dark">
              Device error {unit.error}
              {/^[EM]\d+$/i.test(unit.error)
                ? " — see the manufacturer service guide for this code."
                : ""}
            </p>
          ) : null}

          {!unit.online ? (
            <p className="mt-4 rounded-md border-2 border-border bg-grey-100 px-3 py-2 text-sm font-semibold text-ink/70">
              Unreachable on the LAN. Showing last known settings
              {unit.fetchedAt ? " from earlier" : ""}.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
