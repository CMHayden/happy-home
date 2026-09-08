import type { WeatherIcon } from "@/lib/weather-types";

export type CalendarChore = {
  id: number;
  title: string;
  username: string;
  completed: boolean;
  canToggle: boolean;
};

export type CalendarDay = {
  date: string;
  label: string;
  isToday: boolean;
  weather: {
    temperature: number;
    icon: WeatherIcon;
    precipitationProbability: number | null;
  } | null;
  chores: CalendarChore[];
  events: { id: number; title: string; time: string | null }[];
  activities: { id: number; title: string; time: string | null; icon: string }[];
};

export type CalendarDaysResult = {
  weekStart: string;
  weekEnd: string;
  monthLabel: string;
  days: CalendarDay[];
};
