"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { pressable } from "@/components/ui/card-styles";
import { getPresetIcon } from "@/lib/aircon/preset-icons";
import {
  colorTokenToBg,
  type ClimatePresetRecord,
} from "@/lib/aircon/preset-types";

type ClimateQuickActionsProps = {
  presets: ClimatePresetRecord[];
  pending?: boolean;
  pendingId?: string | null;
  onApply: (presetId: string) => void;
  manageHref?: string;
};

export function ClimateQuickActions({
  presets,
  pending,
  pendingId,
  onApply,
  manageHref = "/climate",
}: ClimateQuickActionsProps) {
  if (presets.length === 0) {
    return (
      <Link
        href={manageHref}
        className={`flex min-h-11 items-center justify-center rounded-lg border-[3px] border-border bg-surface px-3 text-xs font-extrabold tracking-wide uppercase ${pressable}`}
      >
        Manage presets
      </Link>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {presets.slice(0, 3).map((preset) => {
        const Icon = getPresetIcon(preset.icon);
        const busy = pending && pendingId === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            disabled={pending}
            onClick={() => onApply(preset.id)}
            className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border-[3px] border-border px-2 py-2 text-center disabled:opacity-60 ${pressable} ${colorTokenToBg(preset.colorToken)}`}
          >
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" strokeWidth={2.5} />
            ) : (
              <Icon className="size-4 text-ink" strokeWidth={2.5} />
            )}
            <span className="text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
              {preset.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
