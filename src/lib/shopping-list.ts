import "server-only";
import { and, asc, eq, gte, isNotNull, lte } from "drizzle-orm";
import { addDays, getTodayDateString } from "@/lib/date";
import { db } from "@/lib/db";
import { chores, recipes, shoppingListItems } from "@/lib/db/schema";
import { getRecipeById } from "@/lib/recipes";

export type ShoppingListItem = {
  id: number;
  name: string;
  recipeId: number | null;
  mealDate: string | null;
  choreId: number | null;
  checked: boolean;
};

function rowToItem(row: typeof shoppingListItems.$inferSelect): ShoppingListItem {
  return {
    id: row.id,
    name: row.name,
    recipeId: row.recipeId,
    mealDate: row.mealDate,
    choreId: row.choreId,
    checked: row.checked === 1,
  };
}

export function getShoppingListItems(): ShoppingListItem[] {
  return db
    .select()
    .from(shoppingListItems)
    .orderBy(asc(shoppingListItems.checked), asc(shoppingListItems.name))
    .all()
    .map(rowToItem);
}

export function toggleShoppingListItem(id: number, checked: boolean) {
  db.update(shoppingListItems)
    .set({ checked: checked ? 1 : 0 })
    .where(eq(shoppingListItems.id, id))
    .run();
}

export function deleteShoppingListItem(id: number) {
  db.delete(shoppingListItems).where(eq(shoppingListItems.id, id)).run();
}

export function addShoppingListItem(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;

  const existing = db
    .select()
    .from(shoppingListItems)
    .all()
    .find(
      (item) =>
        item.checked === 0 && item.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );

  if (existing) return;

  db.insert(shoppingListItems)
    .values({
      name: trimmed,
      checked: 0,
      createdAt: new Date().toISOString(),
    })
    .run();
}

function addIngredientsForMeal(options: {
  ingredients: string[];
  recipeId: number;
  mealDate: string;
  choreId: number;
}) {
  const existingNames = new Set(
    db
      .select()
      .from(shoppingListItems)
      .where(eq(shoppingListItems.checked, 0))
      .all()
      .map((item) => item.name.trim().toLowerCase()),
  );

  const now = new Date().toISOString();

  for (const ingredient of options.ingredients) {
    const name = ingredient.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (existingNames.has(key)) continue;

    db.insert(shoppingListItems)
      .values({
        name,
        recipeId: options.recipeId,
        mealDate: options.mealDate,
        choreId: options.choreId,
        checked: 0,
        createdAt: now,
      })
      .run();

    existingNames.add(key);
  }
}

export function syncShoppingListFromUpcomingMeals(daysAhead = 7) {
  const today = getTodayDateString();
  const end = addDays(today, daysAhead);

  const mealChores = db
    .select()
    .from(chores)
    .where(
      and(
        isNotNull(chores.recipeId),
        gte(chores.firstDate, today),
        lte(chores.firstDate, end),
      ),
    )
    .all();

  let added = 0;

  for (const chore of mealChores) {
    if (!chore.recipeId) continue;
    const recipe = getRecipeById(chore.recipeId);
    if (!recipe) continue;

    const before = db.select().from(shoppingListItems).all().length;
    addIngredientsForMeal({
      ingredients: recipe.ingredients,
      recipeId: recipe.id,
      mealDate: chore.firstDate,
      choreId: chore.id,
    });
    const after = db.select().from(shoppingListItems).all().length;
    added += after - before;
  }

  return added;
}

export function addRecipeIngredientsForChore(choreId: number, recipeId: number, mealDate: string) {
  const recipe = getRecipeById(recipeId);
  if (!recipe) return;

  addIngredientsForMeal({
    ingredients: recipe.ingredients,
    recipeId: recipe.id,
    mealDate,
    choreId,
  });
}

export function getUpcomingMeals(daysAhead = 7) {
  const today = getTodayDateString();
  const end = addDays(today, daysAhead);

  return db
    .select({
      choreId: chores.id,
      mealDate: chores.firstDate,
      recipeId: chores.recipeId,
      recipeTitle: recipes.title,
      username: chores.username,
    })
    .from(chores)
    .innerJoin(recipes, eq(chores.recipeId, recipes.id))
    .where(and(gte(chores.firstDate, today), lte(chores.firstDate, end)))
    .orderBy(asc(chores.firstDate))
    .all();
}
