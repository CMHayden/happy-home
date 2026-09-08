import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import {
  ActivitiesJar,
  type WeekendForecast,
} from "@/components/activities-jar";
import { getActivityIdeas } from "@/lib/activity-ideas";
import {
  formatWeekdayName,
  getNextSaturday,
  getTodayDateString,
  getWeekRangeForDate,
} from "@/lib/date";
import { getChoreTemplates } from "@/lib/chore-templates";
import { getRecipes } from "@/lib/recipes";
import { getUsernames } from "@/lib/users";
import { getSession } from "@/lib/session";
import type { WeatherIcon } from "@/lib/weather";
import { getWeekForecast } from "@/lib/weather";

function weatherLabelFromIcon(icon: WeatherIcon) {
  switch (icon) {
    case "sun":
      return "Sunny";
    case "rain":
      return "Rain";
    case "storm":
      return "Storm";
    case "fog":
      return "Fog";
    default:
      return "Cloudy";
  }
}

export async function ActivitiesPage() {
  const session = await getSession();
  if (!session) redirect("/");

  const today = getTodayDateString();
  const saturday = getNextSaturday(today);
  const { weekStart } = getWeekRangeForDate(saturday);

  const [ideas, usernames, forecast, choreTemplates, recipes] = await Promise.all([
    Promise.resolve(getActivityIdeas()),
    Promise.resolve(getUsernames()),
    getWeekForecast(weekStart, saturday),
    Promise.resolve(getChoreTemplates()),
    Promise.resolve(getRecipes()),
  ]);

  const saturdayForecast = forecast.find((day) => day.date === saturday);
  const weekendForecast: WeekendForecast = saturdayForecast
    ? {
        dayLabel: formatWeekdayName(saturday),
        temperature: saturdayForecast.temperature,
        label: weatherLabelFromIcon(saturdayForecast.icon),
        icon: saturdayForecast.icon,
      }
    : null;

  return (
    <AppShell
      usernames={usernames}
      currentUsername={session.username}
      choreTemplates={choreTemplates}
      recipes={recipes}
    >
      <div className="min-h-dvh bg-background">
        <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-28 pt-6">
          <ActivitiesJar ideas={ideas} weekendForecast={weekendForecast} />
        </main>
      </div>
    </AppShell>
  );
}
