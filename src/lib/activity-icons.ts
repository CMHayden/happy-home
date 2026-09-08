export type ActivityIconOption = {
  id: string;
  label: string;
  src: string;
};

export const ACTIVITY_ICON_OPTIONS = [
  { id: "boardgames", label: "Board games", src: "/icons/boardgames.png" },
  { id: "movienight", label: "Movie night", src: "/icons/movienight.png" },
  { id: "cinema", label: "Cinema", src: "/icons/cinema.png" },
  { id: "beach", label: "Beach", src: "/icons/beach.png" },
  { id: "picnic", label: "Picnic", src: "/icons/picnic.png" },
  { id: "videogame", label: "Video games", src: "/icons/videogame.png" },
  { id: "bbq", label: "BBQ", src: "/icons/bbq.png" },
  { id: "sunset", label: "Sunset", src: "/icons/sunset.png" },
  { id: "darts", label: "Darts", src: "/icons/darts.png" },
  { id: "pool", label: "Pool", src: "/icons/pool.png" },
  { id: "bowling", label: "Bowling", src: "/icons/bowling.png" },
  { id: "golf", label: "Golf", src: "/icons/golf.png" },
  { id: "baking", label: "Baking", src: "/icons/baking.png" },
  { id: "nightout", label: "Night out", src: "/icons/nightout.png" },
] as const satisfies readonly ActivityIconOption[];

export type ActivityIconId = (typeof ACTIVITY_ICON_OPTIONS)[number]["id"];

export const DEFAULT_ACTIVITY_ICON = "videogame" satisfies ActivityIconId;

const iconById = new Map<string, ActivityIconOption>(
  ACTIVITY_ICON_OPTIONS.map((icon) => [icon.id, icon]),
);

const legacyIconToId: Record<string, ActivityIconId> = {
  "board-games": "boardgames",
  movies: "movienight",
  gaming: "videogame",
  billiards: "pool",
  dancing: "nightout",
  drinks: "nightout",
  karaoke: "nightout",
  ramen: "bbq",
  pizza: "bbq",
  "fast-food": "bbq",
  breakfast: "bbq",
  cooking: "baking",
  running: "beach",
  hiking: "picnic",
  camping: "picnic",
  campfire: "bbq",
  "🎮": "videogame",
  "🎬": "movienight",
  "🍕": "bbq",
  "🎳": "bowling",
  "⛳": "golf",
  "🏖️": "beach",
  "🚶": "picnic",
  "🎉": "nightout",
  "🍽️": "bbq",
  "🧁": "baking",
  "🎵": "nightout",
  "📚": "picnic",
  "🎨": "cinema",
  "🏃": "beach",
  "🌳": "picnic",
  "🎪": "nightout",
  "🎭": "cinema",
  "☕": "bbq",
  "🍿": "movienight",
  "✨": "videogame",
};

export function resolveActivityIcon(
  icon: string | null | undefined,
): ActivityIconOption {
  const trimmed = icon?.trim();
  if (trimmed) {
    const byId = iconById.get(trimmed);
    if (byId) return byId;

    const fromLegacy = legacyIconToId[trimmed];
    if (fromLegacy) {
      const resolved = iconById.get(fromLegacy);
      if (resolved) return resolved;
    }
  }

  return iconById.get(DEFAULT_ACTIVITY_ICON)!;
}

export function normalizeActivityIcon(icon: string | null | undefined) {
  return resolveActivityIcon(icon).id;
}
