"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { AdminActionResult } from "@/app/actions/admin";
import { chunkyCard, sectionHeading } from "@/components/ui/card-styles";

const inputClass =
  "rounded-md border-2 border-ink bg-surface px-2 py-1.5 text-sm text-ink";
const buttonClass =
  "rounded-md border-2 border-ink bg-lavender px-3 py-1.5 text-xs font-extrabold tracking-wide text-ink uppercase";

type AdminFormProps = {
  action: (formData: FormData) => Promise<AdminActionResult>;
  children: React.ReactNode;
};

export function AdminForm({ action, children }: AdminFormProps) {
  const router = useRouter();
  const [state, formAction] = useActionState(
    async (_prev: AdminActionResult | null, formData: FormData) => action(formData),
    null,
  );

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      {children}
      {state && !state.ok ? (
        <p className="text-sm font-semibold text-danger-dark">{state.error}</p>
      ) : null}
      <button type="submit" className={`${buttonClass} w-fit`}>
        Add
      </button>
    </form>
  );
}

type AdminSectionProps = {
  title: string;
  count: number;
  addForm?: React.ReactNode;
  children: React.ReactNode;
};

export function AdminSection({ title, count, addForm, children }: AdminSectionProps) {
  return (
    <section className={`${chunkyCard} overflow-hidden bg-surface`}>
      <div className="flex items-center justify-between gap-3 border-b-[3px] border-ink bg-lavender-light px-4 py-3">
        <h2 className={sectionHeading}>{title}</h2>
        <span className="rounded-md border-2 border-ink bg-surface px-2 py-0.5 text-xs font-extrabold text-ink">
          {count}
        </span>
      </div>
      {addForm ? (
        <div className="grid gap-4 border-b-[3px] border-ink bg-surface-muted p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <p className="mb-2 text-xs font-extrabold tracking-wide text-ink/60 uppercase">
              Add
            </p>
            {addForm}
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-xs font-extrabold tracking-wide text-ink/60 uppercase">
              Records
            </p>
            {children}
          </div>
        </div>
      ) : (
        <div className="bg-surface-muted p-4">{children}</div>
      )}
    </section>
  );
}

export function AdminTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: React.ReactNode[][];
}) {
  if (rows.length === 0) {
    return <p className="text-sm font-semibold text-ink/60">No records yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b-2 border-ink">
            {headers.map((header) => (
              <th
                key={header}
                className="px-2 py-2 text-xs font-extrabold tracking-wide text-ink/60 uppercase"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, index) => (
            <tr key={index} className="border-b border-ink/15">
              {cells.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-2 py-2 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


export function AdminField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}

export { inputClass, buttonClass };
