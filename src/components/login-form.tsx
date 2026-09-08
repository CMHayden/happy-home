"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "@/app/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    login,
    null,
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="flex w-full flex-col gap-5">
      <form
        action={action}
        className="flex flex-col gap-4"
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        data-form-type="other"
      >
        <label className="sr-only" htmlFor="username">
          Username
        </label>
        <div className="flex items-center gap-3 rounded-lg border-[3px] border-ink bg-lavender-light px-4 py-3.5 shadow-[3px_3px_0_#0B0B0B] focus-within:bg-lavender">
          <UserIcon className="size-5 shrink-0 text-ink" />
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-1p-ignore
            data-lpignore="true"
            data-form-type="other"
            required
            placeholder="Username"
            className="w-full bg-transparent text-base font-medium text-ink outline-none placeholder:text-muted"
          />
        </div>

        <label className="sr-only" htmlFor="password">
          Password
        </label>
        <div className="flex items-center gap-3 rounded-lg border-[3px] border-ink bg-lavender-light px-4 py-3.5 shadow-[3px_3px_0_#0B0B0B] focus-within:bg-lavender">
          <LockIcon className="size-5 shrink-0 text-ink" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            data-1p-ignore
            data-lpignore="true"
            data-form-type="other"
            required
            placeholder="Password"
            className="w-full bg-transparent text-base font-medium text-ink outline-none placeholder:text-muted"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="shrink-0 text-ink"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOffIcon className="size-5" />
            ) : (
              <EyeIcon className="size-5" />
            )}
          </button>
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 pt-1 text-sm font-semibold text-ink">
          <span className="relative size-5">
            <input
              type="checkbox"
              name="remember"
              className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
            />
            <span className="absolute inset-0 rounded-sm border-[2.5px] border-ink bg-surface peer-checked:bg-pink" />
            <CheckIcon className="pointer-events-none absolute inset-0 m-auto size-3.5 text-ink opacity-0 peer-checked:opacity-100" />
          </span>
          Remember me
        </label>

        {state?.error ? (
          <p className="rounded-md border-[3px] border-ink bg-danger-light px-4 py-3 text-sm font-semibold text-danger-dark shadow-[3px_3px_0_#0B0B0B]">
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="mt-1 flex items-center justify-center gap-2 rounded-lg border-[3px] border-ink bg-yellow px-4 py-4 text-base font-extrabold tracking-wide text-ink shadow-[4px_4px_0_#0B0B0B] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0B0B0B] disabled:opacity-60"
        >
          {pending ? "LOGGING IN…" : "LOG IN"}
          <ArrowIcon className="size-5" />
        </button>
      </form>

      <aside className="mt-1 flex items-center gap-3 rounded-lg bg-lavender-light px-4 py-4 text-left">
        <ShieldIcon className="size-6 shrink-0 text-lavender-dark" />
        <p className="text-sm font-extrabold tracking-wide text-ink">
          PRIVATE &amp; LOCAL
        </p>
      </aside>
    </div>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19c1.8-3.2 4.2-4.8 7-4.8s5.2 1.6 7 4.8" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function EyeOffIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5" />
      <path d="M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.1 4.1" />
      <path d="M6.1 6.1A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4-.8" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5 10 17.5 19 7" />
    </svg>
  );
}

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3 5 6v5c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z" />
      <rect x="10" y="10" width="4" height="4.5" rx="0.8" />
      <path d="M11 10V9a1 1 0 0 1 2 0v1" />
    </svg>
  );
}
