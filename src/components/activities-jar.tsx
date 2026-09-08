"use client";

import { ActivityIcon } from "@/components/activity-icon";

import { useMemo, useState } from "react";
import {
  chunkyCard,
  metaLabel,
  pressable,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { ActivityIdea } from "@/lib/activity-idea-types";
import { formatActivitySummary } from "@/lib/activity-idea-types";

export type WeekendForecast = {
  dayLabel: string;
  temperature: number;
  label: string;
  icon: import("@/lib/weather").WeatherIcon;
} | null;

type DiscoveryFilter =
  | "at_home"
  | "outdoor"
  | "budget"
  | "tonight"
  | "weekend"
  | "food"
  | "all";

type ActivitiesJarProps = {
  ideas: ActivityIdea[];
  weekendForecast: WeekendForecast;
};

const PRIMARY_FILTERS: Array<{
  id: DiscoveryFilter;
  label: string;
  emoji: string;
  bg: string;
}> = [
  { id: "at_home", label: "At home", emoji: "🏠", bg: "bg-lavender-light" },
  { id: "outdoor", label: "Outdoors", emoji: "☀️", bg: "bg-mint-light" },
  { id: "budget", label: "Under $50", emoji: "💸", bg: "bg-yellow-light" },
  { id: "tonight", label: "Tonight", emoji: "🌙", bg: "bg-pink-light" },
];

const MORE_FILTERS: Array<{
  id: DiscoveryFilter;
  label: string;
}> = [
  { id: "weekend", label: "This weekend" },
  { id: "food", label: "Food" },
];

export function ActivitiesJar({ ideas, weekendForecast }: ActivitiesJarProps) {
  const [discoveryFilter, setDiscoveryFilter] = useState<DiscoveryFilter | null>(
    null,
  );
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [pickedId, setPickedId] = useState<number | null>(null);

  const filteredIdeas = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return ideas.filter((idea) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        idea.title.toLowerCase().includes(normalizedQuery) ||
        formatActivitySummary(idea).toLowerCase().includes(normalizedQuery);

      const matchesDiscovery = matchesDiscoveryFilter(
        idea,
        discoveryFilter,
        weekendForecast,
      );

      return matchesQuery && matchesDiscovery;
    });
  }, [ideas, query, discoveryFilter, weekendForecast]);

  const pickedIdea = filteredIdeas.find((idea) => idea.id === pickedId) ?? null;

  function handlePickRandom() {
    const pool = filteredIdeas.length > 0 ? filteredIdeas : ideas;
    if (pool.length === 0) return;
    const randomIndex = Math.floor(Math.random() * pool.length);
    setPickedId(pool[randomIndex]?.id ?? null);
    setDiscoveryFilter(null);
    setQuery("");
  }

  function handleDiscoveryFilter(id: DiscoveryFilter) {
    setDiscoveryFilter((current) => (current === id ? null : id));
    setQuery("");
  }

  function handleAiSuggestion() {
    setDiscoveryFilter("weekend");
    setShowSearch(false);
    setQuery("");
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col items-center gap-1 text-center">
        <JarIcon className="size-9 text-ink" />
        <h1 className="font-display text-2xl tracking-wide text-ink uppercase">
          Activity Jar
        </h1>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className={`${sectionHeading} text-lg`}>What should we do?</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {PRIMARY_FILTERS.map((filter) => (
            <DiscoveryButton
              key={filter.id}
              emoji={filter.emoji}
              label={filter.label}
              bg={filter.bg}
              active={discoveryFilter === filter.id}
              onClick={() => handleDiscoveryFilter(filter.id)}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMoreFilters((value) => !value)}
            className={`rounded-lg border-2 border-ink px-3 py-2 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase ${pressable} ${
              showMoreFilters ? "bg-lavender" : "bg-surface"
            }`}
          >
            {showMoreFilters ? "Fewer filters" : "More filters"}
          </button>
          {showMoreFilters
            ? MORE_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => handleDiscoveryFilter(filter.id)}
                  className={`rounded-lg border-2 border-ink px-3 py-2 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase ${pressable} ${
                    discoveryFilter === filter.id ? "bg-lavender" : "bg-surface"
                  }`}
                >
                  {filter.label}
                </button>
              ))
            : null}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className={metaLabel}>Your collection</p>
            <h2 className={`${sectionHeading} text-lg`}>Ideas you saved</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowSearch((value) => !value)}
            className={`flex size-11 items-center justify-center rounded-lg border-2 border-ink bg-surface ${pressable}`}
            aria-label={showSearch ? "Hide search" : "Search ideas"}
          >
            <SearchIcon className="size-4" />
          </button>
        </div>

        {showSearch ? (
          <label className="relative block">
            <span className="sr-only">Search activities</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search activities..."
              className="min-h-11 w-full rounded-lg border-[2.5px] border-ink bg-surface py-3 pr-3 pl-10 text-sm font-medium text-ink placeholder:text-muted"
            />
          </label>
        ) : null}

        {discoveryFilter ? (
          <p className="text-[0.65rem] font-extrabold tracking-wide text-ink/60 uppercase">
            Filtered ·{" "}
            {[...PRIMARY_FILTERS, ...MORE_FILTERS]
              .find((filter) => filter.id === discoveryFilter)
              ?.label.toLowerCase()}
            <button
              type="button"
              onClick={() => setDiscoveryFilter(null)}
              className="ml-2 underline"
            >
              Clear
            </button>
          </p>
        ) : null}

        {filteredIdeas.length === 0 ? (
          <p className={`bg-surface px-4 py-4 text-sm font-semibold text-muted ${chunkyCard}`}>
            No activities match right now.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-2.5">
            {filteredIdeas.map((idea) => (
              <li
                key={idea.id}
                className={`flex flex-col gap-2 bg-surface px-3 py-3 ${chunkyCard} ${
                  pickedId === idea.id ? "ring-2 ring-lavender ring-offset-2" : ""
                }`}
              >
                <ActivityIcon icon={idea.icon} size={40} />
                <p className="font-display text-sm leading-tight tracking-wide text-ink uppercase">
                  {idea.title}
                </p>
                <p className="text-[0.6rem] font-extrabold tracking-wide text-ink/60 uppercase">
                  {formatActivitySummary(idea)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`relative bg-lavender px-4 py-5 ${chunkyCard}`}>
        <SparkleIcon className="absolute top-3 right-4 size-4 text-ink/30" />
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-xl tracking-wide text-ink uppercase">
            ✨ Surprise us!
          </h2>
          <p className="text-sm font-semibold leading-snug text-ink/80">
            Can&apos;t decide? We&apos;ll pick something from your ideas.
          </p>
          <button
            type="button"
            onClick={handlePickRandom}
            disabled={ideas.length === 0}
            className={`min-h-11 self-start rounded-lg border-[3px] border-ink bg-ink px-5 py-3 text-xs font-extrabold tracking-wider text-white uppercase shadow-[4px_4px_0_#0B0B0B] disabled:opacity-50 ${pressable} active:shadow-[2px_2px_0_#0B0B0B]`}
          >
            🎲 Pick one
          </button>
          {pickedIdea ? (
            <p className="rounded-lg border-2 border-ink bg-lavender-light px-3 py-2 text-sm font-bold text-ink">
              How about <span className="font-display uppercase">{pickedIdea.title}</span>?
            </p>
          ) : null}
        </div>
      </section>

      <AiRecommendation
        weekendForecast={weekendForecast}
        onFindSomething={handleAiSuggestion}
      />
    </div>
  );
}

function matchesDiscoveryFilter(
  idea: ActivityIdea,
  filter: DiscoveryFilter | null,
  weekendForecast: WeekendForecast,
) {
  if (!filter || filter === "all") return true;

  switch (filter) {
    case "at_home":
      return idea.atHome;
    case "outdoor":
      return idea.outdoors;
    case "weekend": {
      if (!idea.outdoors) return false;
      const rainy =
        weekendForecast?.icon === "rain" || weekendForecast?.icon === "storm";
      if (rainy && idea.needsGoodWeather) return false;
      return true;
    }
    case "budget":
      return idea.priceLevel === 1;
    case "tonight":
      return idea.night;
    case "food":
      return ["bbq", "picnic", "baking", "nightout"].includes(idea.icon);
  }
}

function DiscoveryButton({
  emoji,
  label,
  bg,
  active,
  onClick,
}: {
  emoji: string;
  label: string;
  bg: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[5.5rem] flex-col items-start justify-between rounded-xl border-[3px] border-ink p-3 text-left shadow-[4px_4px_0_#0B0B0B] ${pressable} active:shadow-[2px_2px_0_#0B0B0B] ${
        active ? "bg-lavender" : bg
      }`}
    >
      <span className="text-2xl leading-none">{emoji}</span>
      <span className="font-display text-sm tracking-wide text-ink uppercase">
        {label}
      </span>
    </button>
  );
}

function AiRecommendation({
  weekendForecast,
  onFindSomething,
}: {
  weekendForecast: WeekendForecast;
  onFindSomething: () => void;
}) {
  const isSunny = weekendForecast?.icon === "sun";

  return (
    <section className={`bg-mint-light px-4 py-4 ${chunkyCard}`}>
      <p className={metaLabel}>✨ Need an idea?</p>
      {weekendForecast ? (
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h3 className="font-display text-lg tracking-wide text-ink uppercase">
            {weekendForecast.dayLabel}
          </h3>
          <p className="text-sm font-extrabold text-ink">
            {weekendForecast.temperature}° · {weekendForecast.label}
          </p>
        </div>
      ) : (
        <h3 className="mt-2 font-display text-lg tracking-wide text-ink uppercase">
          This weekend
        </h3>
      )}
      <p className="mt-2 text-sm font-semibold leading-snug text-ink/80">
        {weekendForecast && isSunny
          ? "Perfect weather for something outdoors."
          : weekendForecast
            ? "Maybe keep plans flexible — weather looks mixed."
            : "Check the forecast and pick something fun from your jar."}
      </p>
      <button
        type="button"
        onClick={onFindSomething}
        className={`mt-3 min-h-11 rounded-lg border-[3px] border-ink bg-surface px-4 py-2.5 text-[0.65rem] font-extrabold tracking-wider text-ink uppercase shadow-[3px_3px_0_#0B0B0B] ${pressable} active:shadow-[1px_1px_0_#0B0B0B]`}
      >
        Find something for us
      </button>
      <p className="mt-2 text-[0.6rem] font-medium text-ink/50">
        AI recommendations coming soon — uses weather &amp; your saved ideas.
      </p>
    </section>
  );
}

function JarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10 8h12l2 4v14a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V12l2-4Z" />
      <path d="M12 8V6a4 4 0 0 1 8 0v2" />
      <path d="M14 18c1 1.5 2.5 2 4 2s3-.5 4-2" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" strokeLinecap="round" />
    </svg>
  );
}

function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2l1.4 4.8L18 8.2l-4.6 1.4L12 14l-1.4-4.4L6 8.2l4.6-1.4L12 2Z" />
    </svg>
  );
}
