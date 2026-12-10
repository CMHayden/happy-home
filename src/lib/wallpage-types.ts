import type { ActivityIdea } from "@/lib/activity-idea-types";
import type { CalendarDay } from "@/lib/calendar-types";
import type { ScheduledActivity } from "@/lib/scheduled-activity-types";
import type { DailyForecast, WeatherSnapshot } from "@/lib/weather-types";

export type WallTodayChore = {
  id: number;
  title: string;
  username: string;
  repeat: string;
  effortScore: number;
  completedToday: boolean;
};

export type WallUpNextItem = {
  id: string;
  date: string;
  dayLabel: string;
  title: string;
  time: string | null;
  kind: "chore" | "activity" | "event";
};

export type WallSmartUpdate = {
  icon: string;
  headline: string;
  lines: string[];
};

export type WallScheduleItem = {
  id: string;
  title: string;
  time: string | null;
  kind: "chore" | "activity" | "event" | "outdoor";
  subtitle?: string;
  moved?: string;
};

export type WallSchedulePanel = {
  id: string;
  title: string;
  items: WallScheduleItem[];
};

export type WallGardenTask = {
  id: number;
  title: string;
  dayLabel: string;
};

export type WallpageData = {
  today: string;
  weekdayLabel: string;
  dateLabel: string;
  weather: WeatherSnapshot;
  weekForecast: DailyForecast[];
  weekDays: CalendarDay[];
  todayChores: WallTodayChore[];
  tonightActivities: ScheduledActivity[];
  upNext: WallUpNextItem[];
  smartUpdate: WallSmartUpdate;
  weekSchedulePanels: WallSchedulePanel[];
  weekChoresDone: number;
  weekChoresTotal: number;
  gardenTasks: WallGardenTask[];
  outdoorActivityTitles: string[];
  currentWeekPoints: { username: string; xp: number; level: number }[];
  archivedWeekCount: number;
  weekendIdea: ActivityIdea | null;
  saturdayLabel: string;
  saturdayWeather: {
    temperature: number;
    label: string;
  } | null;
  usernames: string[];
  newsHeadlines: string[];
  insideTemp: number | null;
  climateRooms: {
    id: string;
    name: string;
    temp: number;
    power: boolean;
  }[];
  climateAnyPowered: boolean;
  /** Compact next climate schedule label, or null. */
  climateNextLabel: string | null;
  /** Compact active timer label, or null. */
  climateTimerLabel: string | null;
};

export function formatAssignee(username: string) {
  return username.charAt(0).toUpperCase() + username.slice(1);
}
