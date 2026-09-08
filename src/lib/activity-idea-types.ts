export type ActivityIdea = {
  id: number;
  title: string;
  icon: string;
  priceLevel: number;
  atHome: boolean;
  outdoors: boolean;
  day: boolean;
  night: boolean;
  needsGoodWeather: boolean;
};

export function formatActivitySetting(idea: Pick<ActivityIdea, "atHome" | "outdoors">) {
  if (idea.atHome && idea.outdoors) return "At home or outdoors";
  if (idea.atHome) return "At home";
  return "Outdoors";
}

export function formatActivityWhen(idea: Pick<ActivityIdea, "day" | "night">) {
  if (idea.day && idea.night) return "Day or night";
  if (idea.day) return "Day";
  return "Night";
}

export function formatPriceLevel(priceLevel: number) {
  return "$".repeat(Math.min(Math.max(priceLevel, 1), 3));
}

export function formatActivitySummary(idea: ActivityIdea) {
  const parts = [
    formatActivitySetting(idea),
    formatPriceLevel(idea.priceLevel),
    formatActivityWhen(idea),
  ];
  if (idea.needsGoodWeather) parts.push("Good weather");
  return parts.join(" · ");
}
