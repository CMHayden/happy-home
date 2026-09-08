"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { logout } from "@/app/actions/auth";
import { saveDiscordId } from "@/app/actions/profile";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { UserXpProgress } from "@/lib/progress";
import { xpRemainingToNextLevel } from "@/lib/xp";

type WeekdayTaskCount = {
  date: string;
  label: string;
  done: number;
  remaining: number;
  total: number;
  isToday: boolean;
};

type ProfileViewProps = {
  username: string;
  discordId: string | null;
  progress: UserXpProgress;
  weekdayTasks: WeekdayTaskCount[];
};

export function ProfileView({
  username,
  discordId,
  progress,
  weekdayTasks,
}: ProfileViewProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const remaining = xpRemainingToNextLevel(progress);
  const percent = Math.round(progress.progress * 100);

  function handleSave(formData: FormData) {
    setError(undefined);
    setSaved(false);
    startTransition(async () => {
      const result = await saveDiscordId(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className={metaLabel}>You</p>
        <h1 className={`${sectionHeading} text-2xl`}>{username}</h1>
      </header>

      <section className={`bg-yellow-light p-4 ${chunkyCard}`}>
        <p className={metaLabel}>Progress</p>
        <p className="mt-1 font-display text-3xl tracking-wide text-ink uppercase">
          Level {progress.level}
        </p>
        <p className="mt-2 text-sm font-semibold text-ink/80">
          {progress.xp} XP total · {progress.weekXp} XP this week
        </p>
        <div className="mt-3 h-4 overflow-hidden rounded-md border-[2.5px] border-ink bg-surface">
          <div className="h-full bg-yellow" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-sm font-bold text-ink">
          {remaining} XP to Level {progress.level + 1}
        </p>
        <p className="mt-1 text-xs font-semibold text-ink/60">
          {progress.xpIntoLevel} / {progress.xpForNextLevel} XP through this level
        </p>
      </section>

      <section className={`bg-surface p-4 ${chunkyCard}`}>
        <h2 className={`${sectionHeading} text-sm`}>This week</h2>
        <p className="mt-1 text-xs font-semibold text-ink/60">
          Mon–Fri chores
        </p>
        <WeekTaskChart days={weekdayTasks} />
        <div className="mt-3 flex items-center gap-4 text-[10px] font-extrabold tracking-wide text-ink/70 uppercase">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[2px] border-[1.5px] border-ink bg-mint-dark" />
            Done
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[2px] border-[1.5px] border-ink bg-cloud" />
            Left
          </span>
        </div>
      </section>

      <section className={`bg-surface p-4 ${chunkyCard}`}>
        <h2 className={`${sectionHeading} text-sm`}>Discord tag</h2>
        <form action={handleSave} className="mt-3 flex flex-col gap-3">
          <input
            name="discordId"
            defaultValue={discordId ?? ""}
            placeholder="123456789012345678"
            inputMode="numeric"
            className="w-full rounded-md border-[3px] border-ink bg-lavender-light px-4 py-3 text-base font-medium text-ink outline-none focus:bg-lavender"
          />
          {error ? (
            <p className="text-sm font-semibold text-danger-dark">{error}</p>
          ) : null}
          {saved ? (
            <p className="text-sm font-semibold text-ink/70">Saved.</p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className={`rounded-lg border-[3px] border-ink bg-lavender px-4 py-3 text-sm font-extrabold tracking-wide text-ink uppercase disabled:opacity-60 ${pressable}`}
          >
            {pending ? "Saving…" : "Save Discord ID"}
          </button>
        </form>
      </section>

      <form action={logout}>
        <button
          type="submit"
          className={`w-full rounded-lg border-[3px] border-ink bg-surface px-4 py-3 text-sm font-extrabold tracking-wide text-ink uppercase ${pressable}`}
        >
          Log out
        </button>
      </form>
    </div>
  );
}

function WeekTaskChart({ days }: { days: WeekdayTaskCount[] }) {
  const max = Math.max(...days.map((day) => day.total), 1);

  return (
    <div className="mt-4 flex items-end gap-2">
      {days.map((day) => {
        const barHeight = day.total === 0 ? 8 : Math.max(16, (day.total / max) * 100);
        return (
          <div
            key={day.date}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-lg px-0.5 pb-0.5 pt-1 ${
              day.isToday ? "bg-yellow-light" : ""
            }`}
          >
            <p className="text-[10px] font-extrabold text-ink/70">
              {day.done}/{day.total}
            </p>
            <div className="flex h-24 w-full items-end justify-center">
              <div
                className="flex w-[70%] min-h-2 flex-col overflow-hidden rounded-md border-[2.5px] border-ink"
                style={{ height: `${barHeight}%` }}
              >
                {day.total === 0 ? (
                  <div className="h-full w-full bg-cloud" />
                ) : (
                  <>
                    <div
                      className="w-full bg-cloud"
                      style={{ flex: `${day.remaining} 0 0%` }}
                    />
                    <div
                      className="w-full bg-mint-dark"
                      style={{ flex: `${day.done} 0 0%` }}
                    />
                  </>
                )}
              </div>
            </div>
            <p className="text-[10px] font-extrabold tracking-wide text-ink uppercase">
              {day.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
