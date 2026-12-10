"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  applyClimatePresetAction,
  toggleAirconPower,
} from "@/app/actions/aircon";
import { ClimatePowerButton } from "@/components/climate/climate-power-button";
import { ClimateQuickActions } from "@/components/climate/climate-quick-actions";
import { ClimateStatus } from "@/components/climate/climate-status";
import { ClimateTimerBadge } from "@/components/climate/climate-timer";
import {
  chunkyCard,
  metaLabel,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { ClimatePresetRecord } from "@/lib/aircon/preset-types";
import {
  formatClimateTemp,
  getClimateTheme,
  getRoomIcon,
  isClimateStale,
} from "@/lib/aircon/theme";
import type { ClimateTimerRecord } from "@/lib/aircon/timer-types";
import type { AirconUnitStatus } from "@/lib/aircon/types";

type ClimateHomeWidgetProps = {
  units: AirconUnitStatus[];
  timers?: ClimateTimerRecord[];
  pinnedPresets?: ClimatePresetRecord[];
  upcomingLabel?: string | null;
};

export function ClimateHomeWidget({
  units,
  timers = [],
  pinnedPresets = [],
  upcomingLabel = null,
}: ClimateHomeWidgetProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const timerByUnit = useMemo(() => {
    const map = new Map<string, ClimateTimerRecord>();
    for (const timer of timers) {
      if (timer.status === "pending" || timer.status === "claimed") {
        map.set(timer.unitId, timer);
      }
    }
    return map;
  }, [timers]);

  if (units.length === 0) return null;

  function runPower(unitId: string, power: boolean) {
    setError(undefined);
    setPendingId(unitId);
    startTransition(async () => {
      const result = await toggleAirconPower(unitId, power);
      setPendingId(null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function runPreset(presetId: string) {
    setError(undefined);
    setPendingId(presetId);
    startTransition(async () => {
      const result = await applyClimatePresetAction(presetId);
      setPendingId(null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className={metaLabel}>Comfort</p>
          <h2 className={`${sectionHeading} text-lg`}>Climate</h2>
        </div>
        <Link
          href="/climate"
          className="rounded-md border-2 border-border bg-lavender px-2.5 py-1 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase"
        >
          Control
        </Link>
      </div>

      {error ? (
        <p className="text-sm font-semibold text-danger-dark">{error}</p>
      ) : null}

      {upcomingLabel ? (
        <p className="rounded-md border-2 border-border bg-lavender-light px-3 py-2 text-xs font-semibold text-ink">
          {upcomingLabel}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        {units.map((unit) => (
          <HomeRoomCard
            key={unit.id}
            unit={unit}
            timer={timerByUnit.get(unit.id) ?? null}
            pending={pending && pendingId === unit.id}
            onPower={(power) => runPower(unit.id, power)}
          />
        ))}
      </div>

      <ClimateQuickActions
        presets={pinnedPresets}
        pending={pending}
        pendingId={pendingId}
        onApply={runPreset}
        manageHref="/climate"
      />
    </section>
  );
}

function HomeRoomCard({
  unit,
  timer,
  pending,
  onPower,
}: {
  unit: AirconUnitStatus;
  timer: ClimateTimerRecord | null;
  pending?: boolean;
  onPower: (power: boolean) => void;
}) {
  const theme = getClimateTheme(unit);
  const RoomIcon = getRoomIcon(unit.name);
  const stale = isClimateStale(unit.fetchedAt);

  return (
    <div className={`relative ${chunkyCard} ${theme.cardBg}`}>
      <Link
        href={`/climate?room=${encodeURIComponent(unit.id)}`}
        className="block p-3 pr-14"
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <RoomIcon className="size-3.5 text-ink" strokeWidth={2.5} />
          <span className="truncate text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
            {unit.name}
          </span>
          <ClimateTimerBadge active={timer} />
        </span>
        <span className="mt-2 block font-display text-3xl leading-none tracking-wide text-ink">
          {formatClimateTemp(unit.indoorTemp)}
        </span>
        <ClimateStatus unit={unit} className="mt-1.5" />
        {unit.power && unit.online ? (
          <span className="mt-1 block text-[0.65rem] font-extrabold tracking-wide text-ink/60 uppercase">
            → {formatClimateTemp(unit.targetTemp)}
            {stale ? " · stale" : ""}
          </span>
        ) : null}
      </Link>
      <div className="absolute right-2.5 top-2.5">
        <ClimatePowerButton
          unit={unit}
          pending={pending}
          onToggle={onPower}
          size="sm"
        />
      </div>
    </div>
  );
}
