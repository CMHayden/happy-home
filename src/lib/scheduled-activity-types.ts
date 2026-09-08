export type ScheduledActivity = {
  id: number;
  title: string;
  icon: string;
  date: string;
  time: string | null;
  setting: "at_home" | "outdoors";
  timeOfDay: "day" | "night";
  priceLevel: number;
  withWhom: string;
  notes: string | null;
};

export function formatActivitySetting(setting: ScheduledActivity["setting"]) {
  return setting === "at_home" ? "At home" : "Outdoors";
}

export function formatActivityTimeOfDay(timeOfDay: ScheduledActivity["timeOfDay"]) {
  return timeOfDay === "day" ? "Day" : "Night";
}

export function formatActivityPriceLevel(priceLevel: number) {
  return "$".repeat(Math.min(Math.max(priceLevel, 1), 3));
}
