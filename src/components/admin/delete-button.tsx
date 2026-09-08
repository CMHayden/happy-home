"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { AdminActionResult } from "@/app/actions/admin";

type AdminDeleteFormProps = {
  action: (formData: FormData) => Promise<AdminActionResult>;
  id: number;
  confirmMessage?: string;
};

export function AdminDeleteForm({
  action,
  id,
  confirmMessage = "Delete this record?",
}: AdminDeleteFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(confirmMessage)) return;

    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border-2 border-ink bg-danger px-2 py-1 text-xs font-extrabold tracking-wide text-ink uppercase disabled:opacity-50"
      >
        {pending ? "…" : "Delete"}
      </button>
    </form>
  );
}
