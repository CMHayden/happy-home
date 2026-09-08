import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { CalendarView } from "@/components/calendar-view";
import { getActivityIdeas } from "@/lib/activity-ideas";
import { getCalendarDays } from "@/lib/calendar";
import { getTodayDateString } from "@/lib/date";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getRecipes } from "@/lib/recipes";
import { getUsernames } from "@/lib/users";
import { getSession } from "@/lib/session";

type CalendarPageProps = {
  searchParams: Promise<{ date?: string; week?: string }>;
};

function isValidDateString(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function CalendarPage({ searchParams }: CalendarPageProps) {
  const session = await getSession();
  if (!session) redirect("/");

  const params = await searchParams;
  const today = getTodayDateString();
  const anchorDate =
    (params.date && isValidDateString(params.date) && params.date) ||
    (params.week && isValidDateString(params.week) && params.week) ||
    today;

  const selectedDate = isValidDateString(anchorDate) ? anchorDate : today;

  const [calendar, ideas, usernames, choreTemplates, recipes] = await Promise.all([
    getCalendarDays(selectedDate, session.username, 14),
    Promise.resolve(getActivityIdeas()),
    Promise.resolve(getUsernames()),
    Promise.resolve(getChoreTemplates()),
    Promise.resolve(getRecipes()),
  ]);

  const outdoorActivityTitles = ideas
    .filter((idea) => idea.outdoors)
    .map((idea) => idea.title);

  const visibleSelectedDate = calendar.days.some((day) => day.date === selectedDate)
    ? selectedDate
    : calendar.days[0]?.date ?? today;

  return (
    <AppShell
      usernames={usernames}
      currentUsername={session.username}
      choreTemplates={choreTemplates}
      recipes={recipes}
    >
      <div className="min-h-dvh bg-background">
        <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-28 pt-6">
          <CalendarView
            days={calendar.days}
            selectedDate={visibleSelectedDate}
            monthLabel={calendar.monthLabel}
            currentUsername={session.username}
            outdoorActivityTitles={outdoorActivityTitles}
          />
        </main>
      </div>
    </AppShell>
  );
}
