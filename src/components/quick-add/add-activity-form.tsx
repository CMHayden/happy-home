"use client";

import { useState, useTransition } from "react";
import { createActivity } from "@/app/actions/quick-add";
import { DEFAULT_ACTIVITY_ICON, type ActivityIconId } from "@/lib/activity-icons";
import {
  formatUpcomingDayLabel,
  formatWeekdayLabel,
  getNextDateForWeekday,
  getTodayDateString,
  getWeekdayKeyForDate,
  weekdayKeys,
  type WeekdayKey,
} from "@/lib/date";
import { ActivityIconPicker } from "./emoji-picker";
import {
  ChipButton,
  ChipGroup,
  DateInput,
  FieldLabel,
  FormError,
  QuickAddSheet,
  SubmitButton,
  TextArea,
  TextInput,
} from "./quick-add-sheet";

type AddActivityFormProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export function AddActivityForm({
  open,
  onClose,
  onSuccess,
}: AddActivityFormProps) {
  const today = getTodayDateString();
  const defaultWeekday = getWeekdayKeyForDate(today);

  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [scheduleMode, setScheduleMode] = useState<"weekdays" | "pick">("weekdays");
  const [weekdays, setWeekdays] = useState<WeekdayKey[]>([defaultWeekday]);
  const [pickedDate, setPickedDate] = useState(today);
  const [icon, setIcon] = useState<ActivityIconId>(DEFAULT_ACTIVITY_ICON);
  const [setting, setSetting] = useState<"at_home" | "outdoors">("at_home");
  const [timeOfDay, setTimeOfDay] = useState<"day" | "night">("night");
  const [priceLevel, setPriceLevel] = useState<1 | 2 | 3>(2);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setScheduleMode("weekdays");
      setWeekdays([getWeekdayKeyForDate(getTodayDateString())]);
      setPickedDate(getTodayDateString());
      setIcon(DEFAULT_ACTIVITY_ICON);
      setSetting("at_home");
      setTimeOfDay("night");
      setPriceLevel(2);
      setError(undefined);
    }
  }

  function toggleWeekday(key: WeekdayKey) {
    setScheduleMode("weekdays");
    setWeekdays((current) =>
      current.includes(key)
        ? current.filter((day) => day !== key)
        : [...current, key],
    );
  }

  function handleSubmit(formData: FormData) {
    setError(undefined);

    if (scheduleMode === "pick") {
      formData.set("date", pickedDate);
    } else {
      for (const key of weekdays) {
        formData.append("dates", getNextDateForWeekday(key, today));
      }
    }

    formData.set("setting", setting);
    formData.set("timeOfDay", timeOfDay);
    formData.set("priceLevel", String(priceLevel));

    startTransition(async () => {
      const result = await createActivity(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess();
    });
  }

  const selectedLabels = weekdays
    .slice()
    .sort(
      (a, b) =>
        getNextDateForWeekday(a, today).localeCompare(getNextDateForWeekday(b, today)),
    )
    .map((key) => formatUpcomingDayLabel(getNextDateForWeekday(key, today), today));

  const canSubmit =
    scheduleMode === "pick" ? Boolean(pickedDate) : weekdays.length > 0;

  return (
    <QuickAddSheet
      open={open}
      onClose={onClose}
      title="Add Activity"
      theme="activity"
    >
      <form action={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <FieldLabel>What&apos;s the activity?</FieldLabel>
          <TextInput name="title" placeholder="Board game night" required />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Pick an icon</FieldLabel>
          <ActivityIconPicker value={icon} onChange={setIcon} />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>When?</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {weekdayKeys.map((key) => (
              <ChipButton
                key={key}
                selected={scheduleMode === "weekdays" && weekdays.includes(key)}
                onClick={() => toggleWeekday(key)}
              >
                {formatWeekdayLabel(key).slice(0, 3)}
              </ChipButton>
            ))}
            <ChipButton
              selected={scheduleMode === "pick"}
              onClick={() => setScheduleMode("pick")}
            >
              Pick date
            </ChipButton>
          </div>
          {scheduleMode === "pick" ? (
            <DateInput
              value={pickedDate}
              min={today}
              onChange={setPickedDate}
            />
          ) : weekdays.length > 0 ? (
            <p className="text-sm font-semibold text-ink/70">
              {selectedLabels.join(" · ")}
            </p>
          ) : (
            <p className="text-sm font-semibold text-danger-dark">
              Pick at least one day, or choose a date.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Time (optional)</FieldLabel>
          <TextInput name="time" placeholder="7:00 PM" />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Where?</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["at_home", "At home"],
                ["outdoors", "Outdoors"],
              ] as const
            ).map(([value, label]) => (
              <ChipButton
                key={value}
                selected={setting === value}
                onClick={() => setSetting(value)}
              >
                {label}
              </ChipButton>
            ))}
          </div>
          <input type="hidden" name="setting" value={setting} />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>When in the day?</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["day", "Day"],
                ["night", "Night"],
              ] as const
            ).map(([value, label]) => (
              <ChipButton
                key={value}
                selected={timeOfDay === value}
                onClick={() => setTimeOfDay(value)}
              >
                {label}
              </ChipButton>
            ))}
          </div>
          <input type="hidden" name="timeOfDay" value={timeOfDay} />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Cost</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {([1, 2, 3] as const).map((level) => (
              <ChipButton
                key={level}
                selected={priceLevel === level}
                onClick={() => setPriceLevel(level)}
              >
                {"$".repeat(level)}
              </ChipButton>
            ))}
          </div>
          <input type="hidden" name="priceLevel" value={priceLevel} />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>With whom?</FieldLabel>
          <ChipGroup
            name="withWhom"
            defaultValue="just_us"
            options={[
              { value: "just_us", label: "Just us" },
              { value: "friends", label: "Friends" },
              { value: "family", label: "Family" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Notes (optional)</FieldLabel>
          <TextArea name="notes" placeholder="Bring snacks!" />
        </div>

        <FormError message={error} />
        <SubmitButton label="Save activity" pending={pending} disabled={!canSubmit} />
      </form>
    </QuickAddSheet>
  );
}
