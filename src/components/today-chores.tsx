"use client";

import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { toggleChore } from "@/app/actions/chores";
import { chunkyCard, metaLabel, sectionHeading } from "@/components/ui/card-styles";
import type { TodayChore } from "@/lib/chores";
import { xpForEffort } from "@/lib/xp";

type TodayChoresProps = {
  chores: TodayChore[];
};

type XpPopup = {
  id: number;
  choreId: number;
  xp: number;
};

export function TodayChores({ chores: initialChores }: TodayChoresProps) {
  const [pending, startTransition] = useTransition();
  const [xpPopup, setXpPopup] = useState<XpPopup | null>(null);
  const popupSeq = useRef(0);
  const [optimisticChores, updateOptimisticChores] = useOptimistic(
    initialChores,
    (state, choreId: number) =>
      state.map((chore) =>
        chore.id === choreId
          ? { ...chore, completedToday: !chore.completedToday }
          : chore,
      ),
  );

  const doneCount = optimisticChores.filter((chore) => chore.completedToday).length;
  const todayXp = optimisticChores
    .filter((chore) => chore.completedToday)
    .reduce((sum, chore) => sum + xpForEffort(chore.effortScore), 0);

  useEffect(() => {
    if (!xpPopup) return;
    const timer = window.setTimeout(() => setXpPopup(null), 900);
    return () => window.clearTimeout(timer);
  }, [xpPopup]);

  function handleToggle(choreId: number) {
    const chore = optimisticChores.find((entry) => entry.id === choreId);
    const completing = chore && !chore.completedToday;

    if (completing && chore) {
      popupSeq.current += 1;
      setXpPopup({
        id: popupSeq.current,
        choreId,
        xp: xpForEffort(chore.effortScore),
      });
    }

    startTransition(async () => {
      updateOptimisticChores(choreId);
      await toggleChore(choreId);
    });
  }

  if (optimisticChores.length === 0) {
    return (
      <section className="flex flex-col gap-2.5">
        <h2 className={sectionHeading}>Today</h2>
        <p
          className={`bg-lavender-light px-4 py-4 text-sm font-semibold text-muted ${chunkyCard}`}
        >
          No chores due today — enjoy the calm.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className={metaLabel}>Chores</p>
          <h2 className={`${sectionHeading} text-lg`}>Today</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border-2 border-ink bg-lavender px-2.5 py-1 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
            {doneCount}/{optimisticChores.length} done
          </span>
          {todayXp > 0 ? (
            <span className="rounded-md border-2 border-ink bg-yellow px-2.5 py-1 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
              {todayXp} XP today
            </span>
          ) : null}
        </div>
      </div>

      <ul className={`overflow-hidden bg-lavender-light ${chunkyCard}`}>
        {optimisticChores.map((chore, index) => (
          <li key={chore.id} className="relative">
            {xpPopup?.choreId === chore.id ? (
              <span
                key={xpPopup.id}
                className="pointer-events-none absolute right-4 top-1/2 z-10 -translate-y-1/2 animate-xp-pop rounded-md border-2 border-ink bg-yellow px-2 py-0.5 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase shadow-[2px_2px_0_#0B0B0B]"
              >
                +{xpPopup.xp} XP
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => handleToggle(chore.id)}
              disabled={pending}
              className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-lavender/60 disabled:opacity-70 ${
                index > 0 ? "border-t-[3px] border-ink/20" : ""
              } ${chore.completedToday ? "bg-yellow-light/80" : ""}`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-md border-[2.5px] border-ink ${
                  chore.completedToday ? "bg-yellow" : "bg-surface"
                }`}
                aria-hidden="true"
              >
                {chore.completedToday ? <CheckIcon className="size-3.5" /> : null}
              </span>
              <span
                className={`flex-1 text-[0.95rem] font-bold text-ink ${
                  chore.completedToday ? "line-through opacity-70" : ""
                }`}
              >
                {chore.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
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
