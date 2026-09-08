"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { toggleChore } from "@/app/actions/chores";
import { ActivityIcon } from "@/components/activity-icon";
import {
  chunkyCard,
  metaLabel,
  pressable,
} from "@/components/ui/card-styles";
import type { CalendarDay } from "@/lib/calendar";
import {
  addDays,
  formatWeekdayFull,
  formatWeekdayLetter,
} from "@/lib/date";
import type { WeatherIcon } from "@/lib/weather";

type CalendarViewProps = {
  days: CalendarDay[];
  selectedDate: string;
  monthLabel: string;
  currentUsername: string;
  outdoorActivityTitles: string[];
};

export function CalendarView({
  days,
  selectedDate,
  monthLabel,
  currentUsername,
  outdoorActivityTitles,
}: CalendarViewProps) {
  const router = useRouter();
  const stripRef = useRef<HTMLDivElement>(null);
  const outdoorTitles = new Set(
    outdoorActivityTitles.map((title) => title.toLowerCase()),
  );

  const selectedDay =
    days.find((day) => day.date === selectedDate) ?? days[0]!;
  const selectedIndex = days.findIndex((day) => day.date === selectedDay.date);
  const upcomingDays = days.slice(selectedIndex + 1);

  useEffect(() => {
    const selectedButton = stripRef.current?.querySelector(
      `[data-date="${selectedDate}"]`,
    );
    selectedButton?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [selectedDate]);

  function selectDate(date: string) {
    router.push(`/calendar?date=${date}`, { scroll: false });
  }

  function shiftWeek(direction: -1 | 1) {
    const nextDate = addDays(selectedDate, direction * 7);
    router.push(`/calendar?date=${nextDate}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex justify-center">
        <button
          type="button"
          className="flex items-center gap-1.5"
          aria-label={`${monthLabel}, open month picker`}
        >
          <h1 className="font-display text-3xl tracking-wide text-ink">
            {monthLabel}
          </h1>
          <ChevronDownIcon className="size-5 text-ink" />
        </button>
      </header>

      <div className="relative -mx-5">
        <button
          type="button"
          onClick={() => shiftWeek(-1)}
          aria-label="Previous week"
          className="absolute top-1/2 left-1 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-md border-2 border-ink/30 bg-background/90 text-ink/50"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => shiftWeek(1)}
          aria-label="Next week"
          className="absolute top-1/2 right-1 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-md border-2 border-ink/30 bg-background/90 text-ink/50"
        >
          <ChevronRightIcon className="size-4" />
        </button>

        <div
          ref={stripRef}
          className="flex gap-1.5 overflow-x-auto px-10 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {days.map((day) => {
            const isSelected = day.date === selectedDay.date;
            return (
              <button
                key={day.date}
                type="button"
                data-date={day.date}
                onClick={() => selectDate(day.date)}
                className="flex min-w-[2.75rem] shrink-0 flex-col items-center gap-1 py-1"
              >
                <span className="text-[0.6rem] font-extrabold tracking-wide text-muted uppercase">
                  {formatWeekdayLetter(day.date)}
                </span>
                <span
                  className={`flex size-10 items-center justify-center rounded-full text-sm font-extrabold ${
                    isSelected
                      ? "border-[2.5px] border-ink bg-lavender text-ink shadow-[2px_2px_0_#0B0B0B]"
                      : day.isToday
                        ? "border-2 border-ink/40 text-ink"
                        : "text-ink/80"
                  }`}
                >
                  {day.date.slice(8, 10).replace(/^0/, "")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedDay ? (
        <SelectedDayHero
          day={selectedDay}
          currentUsername={currentUsername}
          outdoorTitles={outdoorTitles}
        />
      ) : null}

      {upcomingDays.length > 0 ? (
        <section className="flex flex-col gap-4">
          <p className={metaLabel}>Upcoming</p>
          {upcomingDays.map((day) => (
            <UpcomingDayRow
              key={day.date}
              day={day}
              outdoorTitles={outdoorTitles}
              onSelect={() => selectDate(day.date)}
            />
          ))}
        </section>
      ) : null}
    </div>
  );
}

function SelectedDayHero({
  day,
  currentUsername,
  outdoorTitles,
}: {
  day: CalendarDay;
  currentUsername: string;
  outdoorTitles: Set<string>;
}) {
  const hasEveningPlans =
    day.events.length > 0 || day.activities.length > 0;

  return (
    <section className={`bg-lavender-light px-4 py-4 ${chunkyCard}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight tracking-wide text-ink uppercase">
            {formatWeekdayFull(day.date)}{" "}
            <span className="text-ink/80">
              {day.date.slice(8, 10).replace(/^0/, "")}
            </span>
          </h2>
          {day.isToday ? (
            <span className="mt-1 inline-block rounded-md border-2 border-ink bg-lavender px-2 py-0.5 text-[0.6rem] font-extrabold tracking-wide text-ink uppercase">
              Today
            </span>
          ) : null}
        </div>
        {day.weather ? (
          <WeatherBadge weather={day.weather} large />
        ) : null}
      </div>

      {day.chores.length > 0 ? (
        <div className="mt-4 flex flex-col gap-2">
          <DayChoreList
            date={day.date}
            chores={day.chores}
            currentUsername={currentUsername}
          />
        </div>
      ) : null}

      {day.events.length > 0 || day.activities.length > 0 ? (
        <ul className={`flex flex-col gap-2 ${day.chores.length > 0 ? "mt-3" : "mt-4"}`}>
          {day.events.map((event) => (
            <li key={`event-${event.id}`}>
              <ScheduleBlock
                title={event.title}
                time={event.time}
                kind="event"
              />
            </li>
          ))}
          {day.activities.map((activity) => (
            <li key={`activity-${activity.id}`}>
              <ScheduleBlock
                title={activity.title}
                time={activity.time}
                icon={activity.icon}
                kind={
                  outdoorTitles.has(activity.title.toLowerCase())
                    ? "outdoor"
                    : "activity"
                }
              />
            </li>
          ))}
        </ul>
      ) : null}

      {!hasEveningPlans ? (
        <p
          className={`text-sm font-semibold text-ink/60 ${
            day.chores.length > 0 ? "mt-3" : "mt-4"
          }`}
        >
          Nothing planned tonight.
        </p>
      ) : null}

      {day.chores.length === 0 && !hasEveningPlans ? (
        <p className="mt-2 text-sm font-semibold text-ink/60">
          A clear day — enjoy the calm.
        </p>
      ) : null}
    </section>
  );
}

function UpcomingDayRow({
  day,
  outdoorTitles,
  onSelect,
}: {
  day: CalendarDay;
  outdoorTitles: Set<string>;
  onSelect: () => void;
}) {
  const hasItems =
    day.chores.length > 0 ||
    day.events.length > 0 ||
    day.activities.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <h3 className="font-display text-sm tracking-wide text-ink uppercase">
          {day.label}
        </h3>
        {day.weather ? <WeatherBadge weather={day.weather} /> : null}
      </button>

      {!hasItems ? (
        <p className="text-sm font-medium text-muted">Nothing planned.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {day.chores.map((chore) => (
            <li key={`chore-${chore.id}`}>
              <ScheduleBlock
                title={chore.title}
                kind="chore"
                subtitle={chore.completed ? "Done" : undefined}
                icon="☐"
              />
            </li>
          ))}
          {day.events.map((event) => (
            <li key={`event-${event.id}`}>
              <ScheduleBlock
                title={event.title}
                time={event.time}
                kind="event"
              />
            </li>
          ))}
          {day.activities.map((activity) => (
            <li key={`activity-${activity.id}`}>
              <ScheduleBlock
                title={activity.title}
                time={activity.time}
                icon={activity.icon}
                kind={
                  outdoorTitles.has(activity.title.toLowerCase())
                    ? "outdoor"
                    : "activity"
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type ScheduleBlockProps = {
  title: string;
  time?: string | null;
  kind: "chore" | "activity" | "event" | "outdoor";
  subtitle?: string;
  icon?: string;
};

function ScheduleBlock({
  title,
  time,
  kind,
  subtitle,
  icon,
}: ScheduleBlockProps) {
  const styles = {
    chore: "bg-lavender-light",
    activity: "bg-pink-light",
    event: "bg-yellow-light",
    outdoor: "bg-mint-light",
  } as const;

  const emoji = {
    chore: "🧹",
    activity: "✨",
    event: "📅",
    outdoor: "🌱",
  } as const;

  const showSpriteIcon =
    icon && (kind === "activity" || kind === "outdoor");

  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border-[2.5px] border-ink px-3 py-2.5 ${styles[kind]}`}
    >
      <span className="text-base leading-none" aria-hidden="true">
        {showSpriteIcon ? (
          <ActivityIcon icon={icon} size={20} />
        ) : (
          icon ?? emoji[kind]
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold tracking-wide text-ink uppercase">
          {title}
        </p>
        {subtitle ? (
          <p className="mt-0.5 text-[0.65rem] font-bold text-ink/60">{subtitle}</p>
        ) : null}
        {time ? (
          <p className="mt-0.5 text-[0.65rem] font-extrabold tracking-wide text-ink/70 uppercase">
            {time}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function DayChoreList({
  date,
  chores,
  currentUsername,
}: {
  date: string;
  chores: CalendarDay["chores"];
  currentUsername: string;
}) {
  const [pending, startTransition] = useTransition();
  const [optimisticChores, updateOptimisticChores] = useOptimistic(
    chores,
    (state, choreId: number) =>
      state.map((chore) =>
        chore.id === choreId ? { ...chore, completed: !chore.completed } : chore,
      ),
  );

  function handleToggle(choreId: number) {
    startTransition(async () => {
      updateOptimisticChores(choreId);
      await toggleChore(choreId, date);
    });
  }

  return (
    <ul className="flex flex-col gap-2">
      {optimisticChores.map((chore) => {
        const assignee =
          chore.username === currentUsername
            ? "You"
            : chore.username.charAt(0).toUpperCase() + chore.username.slice(1);

        const row = (
          <>
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-md border-[2.5px] border-ink ${
                chore.completed ? "bg-yellow" : "bg-surface"
              }`}
              aria-hidden="true"
            >
              {chore.completed ? <CheckIcon className="size-3.5" /> : null}
            </span>
            <span
              className={`flex-1 text-sm font-bold text-ink ${
                chore.completed ? "line-through opacity-60" : ""
              }`}
            >
              {chore.title}
            </span>
            <span className="text-[0.65rem] font-extrabold tracking-wide text-ink/60 uppercase">
              {assignee}
            </span>
          </>
        );

        if (!chore.canToggle) {
          return (
            <li
              key={chore.id}
              className="flex items-center gap-3 rounded-lg border-2 border-ink/20 bg-surface/60 px-3 py-2.5"
            >
              {row}
            </li>
          );
        }

        return (
          <li key={chore.id}>
            <button
              type="button"
              onClick={() => handleToggle(chore.id)}
              disabled={pending}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg border-2 border-ink/20 bg-surface/80 px-3 py-2.5 text-left disabled:opacity-70 ${pressable}`}
            >
              {row}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function WeatherBadge({
  weather,
  large = false,
}: {
  weather: NonNullable<CalendarDay["weather"]>;
  large?: boolean;
}) {
  return (
    <div
      className={`flex shrink-0 items-center gap-1.5 font-extrabold text-ink ${
        large ? "text-lg" : "text-sm"
      }`}
    >
      <MiniWeatherIcon icon={weather.icon} className={large ? "size-7" : "size-5"} />
      <span>{weather.temperature}°</span>
      {weather.precipitationProbability != null && weather.precipitationProbability > 30 ? (
        <span className={`text-ink/60 ${large ? "text-sm" : "text-xs"}`}>
          {weather.precipitationProbability}%
        </span>
      ) : null}
    </div>
  );
}

function MiniWeatherIcon({
  icon,
  className,
}: {
  icon: WeatherIcon;
  className?: string;
}) {
  if (icon === "sun") return <SunIcon className={className} />;
  if (icon === "rain" || icon === "storm") {
    return <RainCloudIcon className={className} />;
  }
  return <CloudIcon className={className} />;
}

function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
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

function SunIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="4" fill="#FFD84D" stroke="#0B0B0B" strokeWidth="1.5" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={12 + Math.cos(rad) * 6}
            y1={12 + Math.sin(rad) * 6}
            x2={12 + Math.cos(rad) * 8}
            y2={12 + Math.sin(rad) * 8}
            stroke="#0B0B0B"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
}

function RainCloudIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.2 2A4 4 0 0 0 7 14Z" stroke="#0B0B0B" />
      <path d="M9 17v2M12 18v2M15 17v2" stroke="#76B7F2" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CloudIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M7 15h10a4 4 0 0 0 0-8 6 6 0 0 0-11.2 2A4 4 0 0 0 7 15Z" stroke="#0B0B0B" />
    </svg>
  );
}
