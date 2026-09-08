import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { recipes } from "@/lib/db/schema";
import {
  parseIngredients,
  serializeIngredients,
  type Recipe,
} from "@/lib/recipe-types";

function rowToRecipe(row: typeof recipes.$inferSelect): Recipe {
  return {
    id: row.id,
    title: row.title,
    ingredients: parseIngredients(row.ingredients),
    effortScore: row.effortScore,
    instructions: row.instructions,
  };
}

export function getRecipes(): Recipe[] {
  return db
    .select()
    .from(recipes)
    .orderBy(asc(recipes.title))
    .all()
    .map(rowToRecipe);
}

export function getRecipeById(id: number): Recipe | null {
  const row = db.select().from(recipes).where(eq(recipes.id, id)).get();
  return row ? rowToRecipe(row) : null;
}

export function createRecipe(input: {
  title: string;
  ingredients: string[];
  effortScore: number;
  instructions: string;
}) {
  const now = new Date().toISOString();
  const result = db
    .insert(recipes)
    .values({
      title: input.title.trim(),
      ingredients: serializeIngredients(input.ingredients),
      effortScore: input.effortScore,
      instructions: input.instructions.trim(),
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return Number(result.lastInsertRowid);
}

export function updateRecipe(
  id: number,
  input: {
    title: string;
    ingredients: string[];
    effortScore: number;
    instructions: string;
  },
) {
  db.update(recipes)
    .set({
      title: input.title.trim(),
      ingredients: serializeIngredients(input.ingredients),
      effortScore: input.effortScore,
      instructions: input.instructions.trim(),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(recipes.id, id))
    .run();
}

export function deleteRecipe(id: number) {
  db.delete(recipes).where(eq(recipes.id, id)).run();
}
