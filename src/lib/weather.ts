import "server-only";

// Bull Creek, Perth
const LATITUDE = -32.0563;
const LONGITUDE = 115.864;

import type { DailyForecast, WeatherIcon, WeatherSnapshot } from "@/lib/weather-types";

export type { DailyForecast, WeatherIcon, WeatherSnapshot } from "@/lib/weather-types";

type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    precipitation_probability?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    precipitation_probability_max?: number[];
  };
};

function weatherFromCode(code: number): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: "Clear", icon: "sun" };
  if (code <= 3) return { label: "Cloudy", icon: "cloud" };
  if (code <= 48) return { label: "Fog", icon: "fog" };
  if (code <= 57) return { label: "Drizzle", icon: "rain" };
  if (code <= 67) return { label: "Rain", icon: "rain" };
  if (code <= 77) return { label: "Snow", icon: "cloud" };
  if (code <= 82) return { label: "Showers", icon: "rain" };
  if (code <= 86) return { label: "Snow", icon: "cloud" };
  if (code >= 95) return { label: "Storm", icon: "storm" };
  return { label: "Cloudy", icon: "cloud" };
}

export async function getWeatherForBullCreek(): Promise<WeatherSnapshot> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(LATITUDE));
  url.searchParams.set("longitude", String(LONGITUDE));
  url.searchParams.set(
    "current",
    "temperature_2m,weather_code,precipitation_probability",
  );
  url.searchParams.set("timezone", "Australia/Perth");

  try {
    const response = await fetch(url, { next: { revalidate: 1800 } });
    if (!response.ok) throw new Error(`Weather API ${response.status}`);

    const data = (await response.json()) as OpenMeteoResponse;
    const current = data.current;
    if (
      current?.temperature_2m == null ||
      current.weather_code == null
    ) {
      throw new Error("Missing weather data");
    }

    const { label, icon } = weatherFromCode(current.weather_code);

    return {
      temperature: Math.round(current.temperature_2m),
      label,
      icon,
      precipitationProbability:
        current.precipitation_probability != null
          ? Math.round(current.precipitation_probability)
          : null,
      location: "Bull Creek",
    };
  } catch {
    return {
      temperature: 0,
      label: "Unavailable",
      icon: "cloud",
      precipitationProbability: null,
      location: "Bull Creek",
    };
  }
}

export async function getWeekForecast(
  weekStart: string,
  weekEnd: string,
): Promise<DailyForecast[]> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(LATITUDE));
  url.searchParams.set("longitude", String(LONGITUDE));
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,precipitation_probability_max",
  );
  url.searchParams.set("timezone", "Australia/Perth");
  url.searchParams.set("start_date", weekStart);
  url.searchParams.set("end_date", weekEnd);

  try {
    const response = await fetch(url, { next: { revalidate: 1800 } });
    if (!response.ok) throw new Error(`Weather API ${response.status}`);

    const data = (await response.json()) as OpenMeteoResponse;
    const daily = data.daily;
    if (!daily?.time?.length) throw new Error("Missing forecast data");

    return daily.time.map((date, index) => {
      const code = daily.weather_code?.[index] ?? 3;
      const { icon } = weatherFromCode(code);
      const temperature = daily.temperature_2m_max?.[index];
      const precipitation = daily.precipitation_probability_max?.[index];

      return {
        date,
        temperature: temperature != null ? Math.round(temperature) : 0,
        icon,
        precipitationProbability:
          precipitation != null ? Math.round(precipitation) : null,
      };
    });
  } catch {
    return [];
  }
}
