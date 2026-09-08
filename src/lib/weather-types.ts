export type WeatherIcon = "sun" | "cloud" | "rain" | "storm" | "fog";

export type WeatherSnapshot = {
  temperature: number;
  label: string;
  icon: WeatherIcon;
  precipitationProbability: number | null;
  location: string;
};

export type DailyForecast = {
  date: string;
  temperature: number;
  icon: WeatherIcon;
  precipitationProbability: number | null;
};
