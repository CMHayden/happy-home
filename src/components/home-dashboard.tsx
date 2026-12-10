import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ActivityIcon } from "@/components/activity-icon";
import { HomeGreeting } from "@/components/home-greeting";
import { TodayChores } from "@/components/today-chores";
import { WeatherCard } from "@/components/weather-card";
import { chunkyCard, metaLabel, sectionHeading } from "@/components/ui/card-styles";
import { getActivitiesForDate, getTonightActivities } from "@/lib/activities";
import { getActivityIdeas } from "@/lib/activity-ideas";
import { formatActivitySummary, type ActivityIdea } from "@/lib/activity-idea-types";
import { ClimateHomeWidget } from "@/components/climate/climate-home-widget";
import { getAirconStatuses, isAirconConfigured } from "@/lib/aircon";
import { listPinnedPresets } from "@/lib/aircon/preset-store";
import { getScheduleDashboard } from "@/lib/aircon/schedule-store";
import { getActiveTimers } from "@/lib/aircon/timers";
import { getTodayChores } from "@/lib/chores";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getRecipes } from "@/lib/recipes";
import { formatTodayDate, getTomorrowDateString } from "@/lib/date";
import { getEventsForDate } from "@/lib/events";
import { applySmartWeatherUpdates, type SmartUpdate } from "@/lib/smart-update";
import { getUsernames } from "@/lib/users";
import { getWeatherForBullCreek } from "@/lib/weather";

type HomeDashboardProps = {
  username: string;
};

export async function HomeDashboard({ username }: HomeDashboardProps) {
  const tomorrow = getTomorrowDateString();
  const smartUpdate = await applySmartWeatherUpdates();

  const [
    weather,
    chores,
    tonightActivities,
    tomorrowActivities,
    tomorrowEvents,
    activityIdeas,
    usernames,
    choreTemplates,
    recipes,
    airconUnits,
    climateTimers,
    pinnedPresets,
    scheduleDashboard,
  ] = await Promise.all([
    getWeatherForBullCreek(),
    Promise.resolve(getTodayChores(username)),
    Promise.resolve(getTonightActivities()),
    Promise.resolve(getActivitiesForDate(tomorrow)),
    Promise.resolve(getEventsForDate(tomorrow)),
    Promise.resolve(getActivityIdeas()),
    Promise.resolve(getUsernames()),
    Promise.resolve(getChoreTemplates()),
    Promise.resolve(getRecipes()),
    isAirconConfigured()
      ? getAirconStatuses()
      : Promise.resolve([]),
    isAirconConfigured()
      ? Promise.resolve(getActiveTimers())
      : Promise.resolve([]),
    isAirconConfigured()
      ? Promise.resolve(listPinnedPresets(3))
      : Promise.resolve([]),
    isAirconConfigured()
      ? Promise.resolve(getScheduleDashboard())
      : Promise.resolve(null),
  ]);

  const { getAutomationHomeLabel } = isAirconConfigured()
    ? await import("@/lib/aircon/automation-engine")
    : { getAutomationHomeLabel: () => null as string | null };

  const automationLabel = isAirconConfigured()
    ? getAutomationHomeLabel()
    : null;

  // Request-time clock on the server (not a client render loop).
  const nowMs = Date.parse(new Date().toISOString());
  const upcomingClimate =
    automationLabel ??
    (scheduleDashboard?.next &&
    Date.parse(scheduleDashboard.next.intendedAt) - nowMs < 12 * 60 * 60 * 1000
      ? `${scheduleDashboard.next.schedule.name} · ${new Intl.DateTimeFormat(
          "en-AU",
          {
            timeZone: "Australia/Perth",
            hour: "numeric",
            minute: "2-digit",
          },
        ).format(new Date(scheduleDashboard.next.intendedAt))}`
      : null);

  const todayLabel = formatTodayDate();
  const upcoming = [
    ...tomorrowActivities.map((item) => ({
      id: `activity-${item.id}`,
      title: item.title,
      time: item.time,
      kind: "activity" as const,
    })),
    ...tomorrowEvents.map((item) => ({
      id: `event-${item.id}`,
      title: item.title,
      time: item.time,
      kind: "event" as const,
    })),
  ].sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));

  const suggestions = activityIdeas.slice(0, 3);

  return (
    <AppShell
      usernames={usernames}
      currentUsername={username}
      choreTemplates={choreTemplates}
      recipes={recipes}
    >
      <div className="min-h-dvh bg-background">
        <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-5 pb-28 pt-6">
          <HomeGreeting username={username} />

          <WeatherCard dateLabel={todayLabel} weather={weather} />

          <ClimateHomeWidget
            units={airconUnits}
            timers={climateTimers}
            pinnedPresets={pinnedPresets}
            upcomingLabel={upcomingClimate}
          />

          <TodayChores chores={chores} />

          <TonightSection activities={tonightActivities} />

          <SmartUpdateSection update={smartUpdate} />

          <UpcomingSection items={upcoming} />

          <WeekendIdeaSection />

          <ActivitySuggestions ideas={suggestions} />
        </main>
      </div>
    </AppShell>
  );
}

type TonightActivity = {
  id: number;
  title: string;
  time: string | null;
  icon: string;
};

function TonightSection({ activities }: { activities: TonightActivity[] }) {
  const hasPlans = activities.length > 0;

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between">
        <div>
          <p className={metaLabel}>Later today</p>
          <h2 className={`${sectionHeading} text-lg`}>Tonight</h2>
        </div>
        {hasPlans ? (
          <span className="rounded-md border-2 border-ink bg-pink px-2 py-0.5 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
            {activities.length} planned
          </span>
        ) : null}
      </div>

      {hasPlans ? (
        <ul className="flex flex-col gap-2.5">
          {activities.map((activity) => (
            <li
              key={activity.id}
              className={`flex items-center gap-3 bg-pink px-4 py-4 ${chunkyCard}`}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-ink bg-pink-light">
                <ActivityIcon icon={activity.icon} size={36} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base tracking-wide text-ink uppercase">
                  {activity.title}
                </p>
                {activity.time ? (
                  <p className="mt-0.5 text-[0.65rem] font-extrabold tracking-wide text-ink/70 uppercase">
                    {activity.time}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p
          className={`bg-surface px-4 py-4 text-sm font-semibold text-muted ${chunkyCard}`}
        >
          Nothing planned yet. Tap + to add an activity.
        </p>
      )}
    </section>
  );
}

function SmartUpdateSection({ update }: { update: SmartUpdate }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div
        className={`flex w-full items-stretch overflow-hidden bg-yellow text-left ${chunkyCard}`}
      >
        <div className="flex flex-1 items-center gap-3 px-4 py-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border-[2.5px] border-ink bg-yellow-light text-2xl">
            {update.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className={metaLabel}>Heads up</p>
            <h2 className={`${sectionHeading} text-sm`}>Smart update</h2>
            <p className="mt-1 text-sm font-bold leading-snug text-ink">
              {update.headline}
            </p>
            {update.lines.map((line) => (
              <p key={line} className="mt-1 text-sm font-semibold leading-snug text-ink/80">
                {line}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

type UpcomingItem = {
  id: string;
  title: string;
  time: string | null;
  kind: "activity" | "event";
};

function UpcomingSection({ items }: { items: UpcomingItem[] }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between">
        <div>
          <p className={metaLabel}>Tomorrow</p>
          <h2 className={`${sectionHeading} text-lg`}>Coming up</h2>
        </div>
        <Link
          href="/calendar"
          className="text-[0.65rem] font-extrabold tracking-wide text-ink/70 uppercase underline"
        >
          Calendar
        </Link>
      </div>

      {items.length === 0 ? (
        <p
          className={`bg-mint-light px-4 py-3.5 text-sm font-semibold text-ink/80 ${chunkyCard}`}
        >
          Tomorrow&apos;s wide open — perfect for a spontaneous plan.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.slice(0, 3).map((item) => (
            <li
              key={item.id}
              className={`flex items-center gap-3 bg-mint-light px-3.5 py-3 ${chunkyCard}`}
            >
              <span
                className={`rounded-md border-2 border-ink px-2 py-0.5 text-[0.6rem] font-extrabold tracking-wide uppercase ${
                  item.kind === "event" ? "bg-pink-light" : "bg-surface"
                }`}
              >
                {item.kind === "event" ? "Event" : "Activity"}
              </span>
              <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
                {item.title}
              </p>
              {item.time ? (
                <span className="shrink-0 text-[0.65rem] font-extrabold tracking-wide text-ink/70 uppercase">
                  {item.time}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function WeekendIdeaSection() {
  return (
    <section className="flex flex-col gap-2.5">
      <div className={`flex overflow-hidden ${chunkyCard}`}>
        <div className="flex flex-1 flex-col justify-center bg-mint px-4 py-4">
          <p className={metaLabel}>Inspiration</p>
          <h2 className={`${sectionHeading} text-sm`}>Weekend idea</h2>
          <p className="mt-1.5 text-sm font-bold leading-snug text-ink">
            Saturday looks perfect for something outdoors!
          </p>
        </div>
        <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-l-[3px] border-ink bg-yellow px-2 py-4">
          <ChunkySun className="size-12" />
          <span className="text-[0.6rem] font-extrabold tracking-wide text-ink uppercase">
            Sunny
          </span>
        </div>
      </div>
    </section>
  );
}

function ActivitySuggestions({
  ideas,
}: {
  ideas: ActivityIdea[];
}) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between">
        <div>
          <p className={metaLabel}>From the jar</p>
          <h2 className={`${sectionHeading} text-lg`}>Try something</h2>
        </div>
        <Link
          href="/activities"
          className="text-[0.65rem] font-extrabold tracking-wide text-ink/70 uppercase underline"
        >
          See all
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {ideas.map((idea) => (
          <Link
            key={idea.id}
            href="/activities"
            className={`flex flex-col gap-2 bg-lavender-light px-3 py-3 ${chunkyCard}`}
          >
            <ActivityIcon icon={idea.icon} size={32} />
            <p className="font-display text-sm leading-tight tracking-wide text-ink uppercase">
              {idea.title}
            </p>
            <span className="text-[0.6rem] font-extrabold tracking-wide text-ink/60 uppercase">
              {formatActivitySummary(idea)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ChunkySun({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none">
      <circle
        cx="32"
        cy="32"
        r="10"
        fill="#FFD84D"
        stroke="#0B0B0B"
        strokeWidth="3"
      />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={32 + Math.cos(rad) * 16}
            y1={32 + Math.sin(rad) * 16}
            x2={32 + Math.cos(rad) * 22}
            y2={32 + Math.sin(rad) * 22}
            stroke="#0B0B0B"
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
