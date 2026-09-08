import "server-only";
import { asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { choreTemplates } from "@/lib/db/schema";

export type ChoreTemplate = {
  id: number;
  title: string;
  effortScore: number;
  needsGoodWeather: boolean;
};

/** Chores that must be done on a dry day — matched case-insensitively by title. */
export const GOOD_WEATHER_CHORE_TITLES = [
  "Mow front",
  "Mow back",
  "Clean car",
  "Hang out laundry",
  "Put on laundry",
] as const;

const goodWeatherTitleSet = new Set(
  GOOD_WEATHER_CHORE_TITLES.map((title) => title.toLowerCase()),
);

export function choreTitleNeedsGoodWeather(title: string) {
  return goodWeatherTitleSet.has(title.trim().toLowerCase());
}

const SEED_TEMPLATES: Omit<ChoreTemplate, "id">[] = [];

function seedChoreTemplatesIfEmpty() {
  if (SEED_TEMPLATES.length === 0) return;
  const [{ value: total }] = db.select({ value: count() }).from(choreTemplates).all();
  if (total > 0) return;

  const createdAt = new Date().toISOString();
  for (const template of SEED_TEMPLATES) {
    db.insert(choreTemplates)
      .values({
        title: template.title,
        effortScore: template.effortScore,
        needsGoodWeather: choreTitleNeedsGoodWeather(template.title) ? 1 : 0,
        createdAt,
      })
      .run();
  }
}

export function getChoreTemplates(): ChoreTemplate[] {
  seedChoreTemplatesIfEmpty();

  return db
    .select({
      id: choreTemplates.id,
      title: choreTemplates.title,
      effortScore: choreTemplates.effortScore,
    })
    .from(choreTemplates)
    .orderBy(asc(choreTemplates.title))
    .all()
    .map((template) => ({
      ...template,
      needsGoodWeather: choreTitleNeedsGoodWeather(template.title),
    }));
}

function findTemplateByTitle(title: string) {
  const normalized = title.trim();
  if (!normalized) return null;

  return db
    .select()
    .from(choreTemplates)
    .where(sql`lower(${choreTemplates.title}) = lower(${normalized})`)
    .get();
}

export function upsertChoreTemplate(title: string, effortScore: number) {
  const normalized = title.trim();
  const existing = findTemplateByTitle(normalized);
  const weatherFlag = choreTitleNeedsGoodWeather(normalized) ? 1 : 0;

  if (existing) {
    if (
      existing.effortScore !== effortScore ||
      existing.needsGoodWeather !== weatherFlag
    ) {
      db.update(choreTemplates)
        .set({ effortScore, needsGoodWeather: weatherFlag })
        .where(eq(choreTemplates.id, existing.id))
        .run();
    }
    return existing.id;
  }

  const result = db
    .insert(choreTemplates)
    .values({
      title: normalized,
      effortScore,
      needsGoodWeather: weatherFlag,
      createdAt: new Date().toISOString(),
    })
    .run();

  return Number(result.lastInsertRowid);
}
