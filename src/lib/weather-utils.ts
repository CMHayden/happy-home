import type { DailyForecast, WeatherIcon } from "@/lib/weather-types";

const BAD_WEATHER_ICONS: WeatherIcon[] = ["rain", "storm"];

/** Rain/storm or meaningful chance of precipitation. */
export function isBadWeather(forecast: DailyForecast) {
  if (BAD_WEATHER_ICONS.includes(forecast.icon)) return true;
  return (
    forecast.precipitationProbability != null &&
    forecast.precipitationProbability >= 40
  );
}

export function isGoodWeather(forecast: DailyForecast) {
  return !isBadWeather(forecast);
}

export function findNextDryDay(
  fromDate: string,
  forecast: DailyForecast[],
  maxDays = 14,
) {
  const byDate = new Map(forecast.map((day) => [day.date, day]));
  for (let offset = 1; offset <= maxDays; offset += 1) {
    const date = addDays(fromDate, offset);
    const day = byDate.get(date);
    if (day && isGoodWeather(day)) return date;
  }
  return null;
}

function addDays(dateStr: string, days: number) {
  const date = new Date(`${dateStr}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}
