"use client";

import { useState, useTransition } from "react";
import { createNote } from "@/app/actions/quick-add";
import {
  FieldLabel,
  FormError,
  QuickAddSheet,
  SubmitButton,
  TextArea,
  TextInput,
} from "./quick-add-sheet";

type AddNoteFormProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export function AddNoteForm({ open, onClose, onSuccess }: AddNoteFormProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleSubmit(formData: FormData) {
    setError(undefined);
    startTransition(async () => {
      const result = await createNote(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess();
    });
  }

  return (
    <QuickAddSheet open={open} onClose={onClose} title="Add Note" theme="note">
      <form action={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <FieldLabel>Title</FieldLabel>
          <TextInput name="title" placeholder="Buy new coffee beans" required />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Note</FieldLabel>
          <TextArea
            name="body"
            placeholder="Try that local roastery we saw last week."
            rows={4}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <FieldLabel>Tags (optional)</FieldLabel>
          <TextInput name="tags" placeholder="Shopping, Coffee" />
        </div>

        <FormError message={error} />
        <SubmitButton label="Add note" pending={pending} />
      </form>
    </QuickAddSheet>
  );
}
