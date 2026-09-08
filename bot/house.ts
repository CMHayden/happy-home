import { and, asc, eq, gte, isNotNull, lte } from "drizzle-orm";
import { isChoreDueOnDate } from "../src/lib/chore-schedule";
import { addDays, getTodayDateString, getWeekRangeForDate } from "../src/lib/date";
import {
  activities,
  choreCompletions,
  chores,
  recipes,
  shoppingListItems,
  users,
} from "../src/lib/db/schema";
import { parseIngredients } from "../src/lib/recipe-types";
import { levelFromXp, xpForEffort } from "../src/lib/xp";
import { db } from "./db";

export function getUsernames() {
  return db
    .select({ username: users.username })
    .from(users)
    .orderBy(asc(users.username))
    .all()
    .map((user) => user.username);
}

export function getTodayChores(username?: string) {
  const today = getTodayDateString();
  const allChores = db.select().from(chores).orderBy(asc(chores.sortOrder)).all();
  const due = allChores.filter((chore) => {
    if (username && chore.username.toLowerCase() !== username.toLowerCase()) {
      return false;
    }
    return isChoreDueOnDate(chore, today);
  });

  const completions = db
    .select()
    .from(choreCompletions)
    .where(eq(choreCompletions.completedDate, today))
    .all();
  const completedIds = new Set(completions.map((row) => row.choreId));

  return due.map((chore) => ({
    id: chore.id,
    title: chore.title,
    username: chore.username,
    effortScore: chore.effortScore,
    done: completedIds.has(chore.id),
  }));
}

export function getActivitiesForDate(date = getTodayDateString()) {
  return db
    .select()
    .from(activities)
    .where(eq(activities.date, date))
    .orderBy(asc(activities.time), asc(activities.title))
    .all();
}

export function getShoppingItems() {
  return db
    .select()
    .from(shoppingListItems)
    .orderBy(asc(shoppingListItems.checked), asc(shoppingListItems.name))
    .all()
    .map((item) => ({
      id: item.id,
      name: item.name,
      mealDate: item.mealDate,
      checked: item.checked === 1,
    }));
}

export function addShoppingItem(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Enter an item name." };

  const existing = getShoppingItems().find(
    (item) => !item.checked && item.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (existing) return { ok: true as const, added: false, name: existing.name };

  db.insert(shoppingListItems)
    .values({
      name: trimmed,
      checked: 0,
      createdAt: new Date().toISOString(),
    })
    .run();

  return { ok: true as const, added: true, name: trimmed };
}

export function tickShoppingItem(query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return { ok: false as const, error: "Say which item." };

  const open = getShoppingItems().filter((item) => !item.checked);
  const exact = open.find((item) => item.name.toLowerCase() === needle);
  const partial = open.filter((item) => item.name.toLowerCase().includes(needle));
  const match = exact ?? (partial.length === 1 ? partial[0] : undefined);

  if (!match) {
    if (partial.length > 1) {
      return {
        ok: false as const,
        error: `Several matches: ${partial.map((item) => item.name).join(", ")}`,
      };
    }
    return { ok: false as const, error: `Nothing on the list matches “${query.trim()}”.` };
  }

  db.update(shoppingListItems)
    .set({ checked: 1 })
    .where(eq(shoppingListItems.id, match.id))
    .run();

  return { ok: true as const, name: match.name };
}

export function getUpcomingMeals(daysAhead = 7) {
  const today = getTodayDateString();
  const end = addDays(today, daysAhead);

  return db
    .select({
      mealDate: chores.firstDate,
      recipeTitle: recipes.title,
      username: chores.username,
    })
    .from(chores)
    .innerJoin(recipes, eq(chores.recipeId, recipes.id))
    .where(
      and(
        isNotNull(chores.recipeId),
        gte(chores.firstDate, today),
        lte(chores.firstDate, end),
      ),
    )
    .orderBy(asc(chores.firstDate))
    .all();
}

export function getRecipes() {
  return db
    .select()
    .from(recipes)
    .orderBy(asc(recipes.title))
    .all()
    .map((row) => ({
      id: row.id,
      title: row.title,
      effortScore: row.effortScore,
      ingredients: parseIngredients(row.ingredients),
      instructions: row.instructions,
    }));
}

export function findRecipe(query: string) {
  const needle = query.trim().toLowerCase();
  const all = getRecipes();
  if (!needle) return all[0] ?? null;

  return (
    all.find((recipe) => recipe.title.toLowerCase() === needle) ??
    all.find((recipe) => recipe.title.toLowerCase().includes(needle)) ??
    null
  );
}

export function getWeekPoints(date = getTodayDateString()) {
  const { weekStart, weekEnd } = getWeekRangeForDate(date);
  const names = getUsernames();

  const allCompletions = db
    .select({
      username: chores.username,
      effortScore: choreCompletions.effortScore,
      completedDate: choreCompletions.completedDate,
    })
    .from(choreCompletions)
    .innerJoin(chores, eq(choreCompletions.choreId, chores.id))
    .all();

  const scores = names.map((username) => {
    const theirs = allCompletions.filter((row) => row.username === username);
    const weekXp = theirs
      .filter(
        (row) => row.completedDate >= weekStart && row.completedDate <= weekEnd,
      )
      .reduce((total, row) => total + xpForEffort(row.effortScore), 0);
    const lifetimeXp = theirs.reduce(
      (total, row) => total + xpForEffort(row.effortScore),
      0,
    );
    const progress = levelFromXp(lifetimeXp);

    return {
      username,
      xp: weekXp,
      level: progress.level,
    };
  });

  scores.sort((a, b) => b.xp - a.xp || a.username.localeCompare(b.username));

  return { weekStart, weekEnd, scores };
}

export function formatLeaderboard(
  scores: Array<{ username: string; xp: number; level: number }>,
) {
  if (scores.length === 0) return "No one on the board yet.";

  const medals = ["🥇", "🥈", "🥉"];
  return scores
    .map((row, index) => {
      const rank = medals[index] ?? `${index + 1}.`;
      return `${rank} **${row.username}** — ${row.xp} XP this week · Level ${row.level}`;
    })
    .join("\n");
}
