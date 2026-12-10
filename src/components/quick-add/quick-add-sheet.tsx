"use client";

import { createContext, useContext, type ChangeEvent, type ReactNode } from "react";

export type FormThemeKey = "chore" | "activity" | "event" | "note";

type FormTheme = {
  header: string;
  input: string;
  inputFocus: string;
  chipSelected: string;
  button: string;
};

const formThemes: Record<FormThemeKey, FormTheme> = {
  chore: {
    header: "bg-lavender-light",
    input: "bg-lavender-light",
    inputFocus: "focus:bg-lavender",
    chipSelected: "bg-lavender",
    button: "bg-lavender",
  },
  activity: {
    header: "bg-pink-light",
    input: "bg-pink-light",
    inputFocus: "focus:bg-pink",
    chipSelected: "bg-pink",
    button: "bg-pink",
  },
  event: {
    header: "bg-yellow-light",
    input: "bg-yellow-light",
    inputFocus: "focus:bg-yellow",
    chipSelected: "bg-yellow",
    button: "bg-yellow",
  },
  note: {
    header: "bg-mint-light",
    input: "bg-mint-light",
    inputFocus: "focus:bg-mint",
    chipSelected: "bg-mint",
    button: "bg-mint",
  },
};

const chipSelectedPeerClass: Record<FormThemeKey, string> = {
  chore: "peer-checked:bg-lavender",
  activity: "peer-checked:bg-pink",
  event: "peer-checked:bg-yellow",
  note: "peer-checked:bg-mint",
};

const FormThemeContext = createContext<FormTheme>(formThemes.chore);
const FormThemeKeyContext = createContext<FormThemeKey>("chore");

export function useFormTheme() {
  return useContext(FormThemeContext);
}

function useFormThemeKey() {
  return useContext(FormThemeKeyContext);
}

const fieldClass =
  "w-full rounded-md border-[3px] border-ink px-4 py-3 text-base font-medium text-ink outline-none placeholder:text-muted";

type QuickAddSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  theme: FormThemeKey;
  children: ReactNode;
};

export function QuickAddSheet({
  open,
  onClose,
  title,
  theme,
  children,
}: QuickAddSheetProps) {
  if (!open) return null;

  const colors = formThemes[theme];

  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-ink/40"
        onClick={onClose}
      />
      <div className="relative mx-auto flex max-h-[min(92dvh,calc(100dvh-1rem))] w-full max-w-md flex-col overflow-hidden rounded-t-xl border-[3px] border-b-0 border-ink bg-background shadow-[0_-4px_0_#0B0B0B]">
        <div
          className={`shrink-0 flex items-center justify-between border-b border-ink/15 px-5 py-4 ${colors.header}`}
        >
          <h2 className="font-display text-xl tracking-tight text-ink uppercase">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded border-2 border-ink bg-surface text-lg font-bold"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <FormThemeContext.Provider value={colors}>
          <FormThemeKeyContext.Provider value={theme}>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </FormThemeKeyContext.Provider>
        </FormThemeContext.Provider>
      </div>
    </div>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <label className="text-xs font-extrabold tracking-wide text-ink uppercase">
      {children}
    </label>
  );
}

export function TextInput({
  name,
  placeholder,
  required,
  defaultValue,
}: {
  name: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  const theme = useFormTheme();
  return (
    <input
      name={name}
      placeholder={placeholder}
      required={required}
      defaultValue={defaultValue}
      className={`${fieldClass} ${theme.input} ${theme.inputFocus}`}
    />
  );
}

export function TextArea({
  name,
  placeholder,
  rows = 3,
  required,
}: {
  name: string;
  placeholder?: string;
  rows?: number;
  required?: boolean;
}) {
  const theme = useFormTheme();
  return (
    <textarea
      name={name}
      placeholder={placeholder}
      rows={rows}
      required={required}
      className={`${fieldClass} resize-none ${theme.input} ${theme.inputFocus}`}
    />
  );
}

export function Select({
  name,
  required,
  defaultValue,
  value,
  onChange,
  children,
}: {
  name: string;
  required?: boolean;
  defaultValue?: string;
  value?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
}) {
  const theme = useFormTheme();
  return (
    <select
      name={name}
      required={required}
      defaultValue={defaultValue}
      value={value}
      onChange={onChange}
      className={`${fieldClass} ${theme.input} ${theme.inputFocus}`}
    >
      {children}
    </select>
  );
}

export function DateInput({
  name,
  value,
  defaultValue,
  min,
  onChange,
  required,
}: {
  name?: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  onChange?: (value: string) => void;
  required?: boolean;
}) {
  const theme = useFormTheme();
  return (
    <input
      type="date"
      name={name}
      value={value}
      defaultValue={defaultValue}
      min={min}
      required={required}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      className={`${fieldClass} ${theme.input} ${theme.inputFocus}`}
    />
  );
}

export function ChipButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const theme = useFormTheme();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border-2 border-ink px-3 py-1.5 text-sm font-semibold ${
        selected ? theme.chipSelected : "bg-surface"
      }`}
    >
      {children}
    </button>
  );
}

export function ChipGroup({
  name,
  options,
  defaultValue,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
}) {
  const themeKey = useFormThemeKey();
  const peerClass = chipSelectedPeerClass[themeKey];

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <label key={option.value} className="cursor-pointer">
          <input
            type="radio"
            name={name}
            value={option.value}
            defaultChecked={option.value === defaultValue}
            className="peer sr-only"
            required
          />
          <span
            className={`inline-flex rounded-md border-2 border-ink bg-surface px-3 py-1.5 text-sm font-semibold text-ink ${peerClass}`}
          >
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export function SubmitButton({
  label,
  pending,
  disabled,
}: {
  label: string;
  pending?: boolean;
  disabled?: boolean;
}) {
  const theme = useFormTheme();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={`mt-2 w-full rounded-lg border-[3px] border-ink px-4 py-4 text-base font-extrabold tracking-wide text-ink uppercase shadow-[4px_4px_0_#0B0B0B] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0B0B0B] disabled:opacity-60 ${theme.button}`}
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="rounded-md border-[3px] border-ink bg-danger-light px-4 py-3 text-sm font-semibold text-danger-dark">
      {message}
    </p>
  );
}
