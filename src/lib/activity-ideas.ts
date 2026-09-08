import "server-only";
import { asc, eq } from "drizzle-orm";
import type { ActivityIdea } from "@/lib/activity-idea-types";
import { db } from "@/lib/db";
import {
  type ActivityIdeaCategory,
  activityIdeas,
} from "@/lib/db/schema";

type SeedIdea = Omit<ActivityIdea, "id">;

const SEED_IDEAS: SeedIdea[] = [
  {
    title: "Baking",
    icon: "baking",
    atHome: true,
    outdoors: false,
    priceLevel: 1,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Beach",
    icon: "beach",
    atHome: false,
    outdoors: true,
    priceLevel: 1,
    day: true,
    night: false,
    needsGoodWeather: true,
  },
  {
    title: "BBQ",
    icon: "bbq",
    atHome: true,
    outdoors: false,
    priceLevel: 1,
    day: true,
    night: false,
    needsGoodWeather: true,
  },
  {
    title: "Board games",
    icon: "boardgames",
    atHome: true,
    outdoors: true,
    priceLevel: 1,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Bowling",
    icon: "bowling",
    atHome: false,
    outdoors: true,
    priceLevel: 2,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Cinema",
    icon: "cinema",
    atHome: false,
    outdoors: true,
    priceLevel: 2,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Darts",
    icon: "darts",
    atHome: false,
    outdoors: true,
    priceLevel: 2,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Mini golf",
    icon: "golf",
    atHome: false,
    outdoors: true,
    priceLevel: 2,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Movie night",
    icon: "movienight",
    atHome: true,
    outdoors: false,
    priceLevel: 1,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Night out",
    icon: "nightout",
    atHome: false,
    outdoors: true,
    priceLevel: 3,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Picnic",
    icon: "picnic",
    atHome: false,
    outdoors: true,
    priceLevel: 1,
    day: true,
    night: false,
    needsGoodWeather: true,
  },
  {
    title: "Pool",
    icon: "pool",
    atHome: false,
    outdoors: true,
    priceLevel: 2,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
  {
    title: "Sunset",
    icon: "sunset",
    atHome: false,
    outdoors: true,
    priceLevel: 1,
    day: true,
    night: true,
    needsGoodWeather: true,
  },
  {
    title: "Video games",
    icon: "videogame",
    atHome: true,
    outdoors: false,
    priceLevel: 1,
    day: true,
    night: true,
    needsGoodWeather: false,
  },
];

function categoryForIdea(idea: SeedIdea): ActivityIdeaCategory {
  if (idea.atHome && !idea.outdoors) return "at_home";
  if (idea.outdoors && !idea.atHome) return "outdoor";
  return "indoor";
}

const TITLE_ALIASES: Record<string, string> = {
  "mini golf": "golf",
  "beach day": "beach",
  bowling: "bowling",
  "picnic in the park": "picnic",
  "bake something": "baking",
};

function seedActivityIdeas() {
  const createdAt = new Date().toISOString();
  const existing = db.select().from(activityIdeas).all();
  const claimed = new Set<number>();

  for (const idea of SEED_IDEAS) {
    const values = {
      title: idea.title,
      category: categoryForIdea(idea),
      atHome: idea.atHome ? 1 : 0,
      outdoors: idea.outdoors ? 1 : 0,
      day: idea.day ? 1 : 0,
      night: idea.night ? 1 : 0,
      needsGoodWeather: idea.needsGoodWeather ? 1 : 0,
      priceLevel: idea.priceLevel,
      icon: idea.icon,
    };

    const match =
      existing.find(
        (row) => !claimed.has(row.id) && row.icon === idea.icon,
      ) ??
      existing.find(
        (row) =>
          !claimed.has(row.id) &&
          row.title.toLowerCase() === idea.title.toLowerCase(),
      ) ??
      existing.find(
        (row) =>
          !claimed.has(row.id) &&
          TITLE_ALIASES[row.title.toLowerCase()] === idea.icon,
      );

    if (match) {
      claimed.add(match.id);
      db.update(activityIdeas).set(values).where(eq(activityIdeas.id, match.id)).run();
    } else {
      db.insert(activityIdeas)
        .values({ ...values, createdAt })
        .run();
    }
  }

  for (const row of existing) {
    if (claimed.has(row.id)) continue;
    const title = row.title.toLowerCase();
    const isSeededIcon = SEED_IDEAS.some((idea) => idea.icon === row.icon);
    if (title in TITLE_ALIASES || title === "try new restaurant" || isSeededIcon) {
      db.delete(activityIdeas).where(eq(activityIdeas.id, row.id)).run();
    }
  }
}

function rowToIdea(row: typeof activityIdeas.$inferSelect): ActivityIdea {
  return {
    id: row.id,
    title: row.title,
    icon: row.icon,
    priceLevel: row.priceLevel,
    atHome: row.atHome === 1,
    outdoors: row.outdoors === 1,
    day: row.day === 1,
    night: row.night === 1,
    needsGoodWeather: row.needsGoodWeather === 1,
  };
}

export function getActivityIdeas(): ActivityIdea[] {
  seedActivityIdeas();

  return db
    .select()
    .from(activityIdeas)
    .orderBy(asc(activityIdeas.title))
    .all()
    .map(rowToIdea);
}
