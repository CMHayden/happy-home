"use client";

import { useMemo, useState } from "react";
import type { ChoreTemplate } from "@/lib/chore-templates";
import { useFormTheme } from "./quick-add-sheet";

type ChoreTemplateComboboxProps = {
  templates: ChoreTemplate[];
  value: string;
  onChange: (title: string, effortScore: number | null) => void;
};

export function ChoreTemplateCombobox({
  templates,
  value,
  onChange,
}: ChoreTemplateComboboxProps) {
  const theme = useFormTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    setQuery(value);
  }

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return templates;
    return templates.filter((template) =>
      template.title.toLowerCase().includes(normalized),
    );
  }, [query, templates]);

  const exactMatch = useMemo(
    () =>
      templates.find(
        (template) => template.title.toLowerCase() === query.trim().toLowerCase(),
      ) ?? null,
    [query, templates],
  );

  function selectTemplate(template: ChoreTemplate) {
    setQuery(template.title);
    onChange(template.title, template.effortScore);
    setOpen(false);
  }

  function selectNewTitle(title: string) {
    const trimmed = title.trim();
    setQuery(trimmed);
    onChange(trimmed, exactMatch?.effortScore ?? null);
    setOpen(false);
  }

  return (
    <div className="relative">
      <input type="hidden" name="title" value={value} required />
      <input
        value={query}
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          const match = templates.find(
            (template) =>
              template.title.toLowerCase() === next.trim().toLowerCase(),
          );
          onChange(next.trim(), match?.effortScore ?? null);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 150);
        }}
        placeholder="Search or add a chore…"
        autoComplete="off"
        className={`w-full rounded-md border-[3px] border-ink px-4 py-3 text-base font-medium text-ink outline-none placeholder:text-muted ${theme.input} ${theme.inputFocus}`}
      />

      {open && (filtered.length > 0 || query.trim()) ? (
        <ul className="absolute z-10 mt-2 max-h-56 w-full overflow-y-auto rounded-md border-[3px] border-ink bg-surface shadow-[4px_4px_0_#0B0B0B]">
          {filtered.map((template) => (
            <li key={template.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-lavender-light"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectTemplate(template)}
              >
                <span className="font-semibold text-ink">
                  {template.needsGoodWeather ? "☀️ " : null}
                  {template.title}
                </span>
                <span className="shrink-0 text-xs font-extrabold tracking-wide text-ink/60 uppercase">
                  EV {template.effortScore}
                </span>
              </button>
            </li>
          ))}

          {query.trim() && !exactMatch ? (
            <li>
              <button
                type="button"
                className="flex w-full items-center gap-2 border-t-2 border-ink/10 px-4 py-3 text-left font-semibold text-ink hover:bg-lavender-light"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectNewTitle(query)}
              >
                <span className="text-lg leading-none">+</span>
                Add &quot;{query.trim()}&quot;
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
