"use client";

import { useTransition, useState } from "react";
import { createEvent } from "@/app/actions/quick-add";
import { getTodayDateString } from "@/lib/date";
import {
  ChipGroup,
  DateInput,
  FieldLabel,
  FormError,
  QuickAddSheet,
  SubmitButton,
  TextInput,
} from "./quick-add-sheet";

type AddEventFormProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export function AddEventForm({ open, onClose, onSuccess }: AddEventFormProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const today = getTodayDateString();

  function handleSubmit(formData: FormData) {
    setError(undefined);
    startTransition(async () => {
      const result = await createEvent(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess();
    });
  }

  return (
    <QuickAddSheet open={open} onClose={onClose} title="Add Event" theme="event">
      <form action={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <FieldLabel>Event title</FieldLabel>
          <TextInput name="title" placeholder="Dinner at Mia's" required />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>When</FieldLabel>
          <DateInput name="date" required defaultValue={today} />
          <TextInput name="time" placeholder="6:30 PM" />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Calendar</FieldLabel>
          <ChipGroup
            name="calendar"
            defaultValue="personal"
            options={[
              { value: "personal", label: "Personal" },
              { value: "family", label: "Family" },
              { value: "household", label: "Household" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Reminder</FieldLabel>
          <ChipGroup
            name="reminder"
            defaultValue="1hour"
            options={[
              { value: "none", label: "None" },
              { value: "15min", label: "15 min before" },
              { value: "1hour", label: "1 hour before" },
              { value: "1day", label: "1 day before" },
            ]}
          />
        </div>

        <FormError message={error} />
        <SubmitButton label="Add event" pending={pending} />
      </form>
    </QuickAddSheet>
  );
}
