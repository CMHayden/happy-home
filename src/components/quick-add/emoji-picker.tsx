"use client";

import { ActivityIcon } from "@/components/activity-icon";
import {
  ACTIVITY_ICON_OPTIONS,
  DEFAULT_ACTIVITY_ICON,
  type ActivityIconId,
} from "@/lib/activity-icons";
import { useFormTheme } from "./quick-add-sheet";

type ActivityIconPickerProps = {
  name?: string;
  value: ActivityIconId;
  onChange: (iconId: ActivityIconId) => void;
};

export function ActivityIconPicker({
  name = "icon",
  value,
  onChange,
}: ActivityIconPickerProps) {
  const theme = useFormTheme();

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-7">
        {ACTIVITY_ICON_OPTIONS.map((icon) => (
          <button
            key={icon.id}
            type="button"
            onClick={() => onChange(icon.id)}
            aria-label={`Select ${icon.label}`}
            aria-pressed={value === icon.id}
            title={icon.label}
            className={`flex min-h-12 items-center justify-center rounded-lg border-[2.5px] border-ink p-1 transition-transform active:translate-x-[1px] active:translate-y-[1px] ${
              value === icon.id
                ? `${theme.chipSelected} shadow-[2px_2px_0_#0B0B0B]`
                : "bg-background"
            }`}
          >
            <ActivityIcon icon={icon.id} size={40} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function useDefaultActivityIcon() {
  return DEFAULT_ACTIVITY_ICON;
}

/** @deprecated Use ActivityIconPicker */
export const EmojiPicker = ActivityIconPicker;
