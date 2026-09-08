"use server";

import { revalidatePath } from "next/cache";
import {
  createRecipe,
  deleteRecipe,
  updateRecipe,
} from "@/lib/recipes";
import { parseIngredients } from "@/lib/recipe-types";
import { getSession } from "@/lib/session";

export type RecipeActionResult = { ok: true } | { ok: false; error: string };

async function requireSession() {
  const session = await getSession();
  if (!session) return null;
  return session;
}

function revalidateRecipePaths() {
  for (const path of ["/recipes", "/shopping", "/", "/calendar"]) {
    revalidatePath(path);
  }
}

export async function saveRecipe(formData: FormData): Promise<RecipeActionResult> {
  if (!(await requireSession())) return { ok: false, error: "Not signed in." };

  const id = Number(formData.get("id"));
  const title = String(formData.get("title") ?? "").trim();
  const ingredientsRaw = String(formData.get("ingredients") ?? "");
  const instructions = String(formData.get("instructions") ?? "").trim();
  const effortScore = Number(formData.get("effortScore") ?? 3);

  if (!title || !instructions) {
    return { ok: false, error: "Title and instructions are required." };
  }

  const ingredients = parseIngredients(ingredientsRaw);
  if (ingredients.length === 0) {
    return { ok: false, error: "Add at least one ingredient." };
  }

  const score = Number.isFinite(effortScore) ? effortScore : 3;

  if (Number.isInteger(id) && id > 0) {
    updateRecipe(id, { title, ingredients, effortScore: score, instructions });
  } else {
    createRecipe({ title, ingredients, effortScore: score, instructions });
  }

  revalidateRecipePaths();
  return { ok: true };
}

export async function removeRecipe(formData: FormData): Promise<RecipeActionResult> {
  if (!(await requireSession())) return { ok: false, error: "Not signed in." };

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "Invalid recipe." };
  }

  deleteRecipe(id);
  revalidateRecipePaths();
  return { ok: true };
}
