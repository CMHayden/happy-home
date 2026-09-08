"use server";

import { revalidatePath } from "next/cache";
import {
  addShoppingListItem,
  deleteShoppingListItem,
  syncShoppingListFromUpcomingMeals,
  toggleShoppingListItem,
} from "@/lib/shopping-list";
import { getSession } from "@/lib/session";

export type ShoppingActionResult = { ok: true; added?: number } | { ok: false; error: string };

async function requireSession() {
  const session = await getSession();
  if (!session) return null;
  return session;
}

function revalidateShoppingPaths() {
  for (const path of ["/shopping", "/"]) {
    revalidatePath(path);
  }
}

export async function addShoppingItem(formData: FormData): Promise<ShoppingActionResult> {
  if (!(await requireSession())) return { ok: false, error: "Not signed in." };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "Enter an item name." };

  addShoppingListItem(name);
  revalidateShoppingPaths();
  return { ok: true };
}

export async function toggleShoppingItem(formData: FormData): Promise<ShoppingActionResult> {
  if (!(await requireSession())) return { ok: false, error: "Not signed in." };

  const id = Number(formData.get("id"));
  const checked = formData.get("checked") === "true";
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "Invalid item." };
  }

  toggleShoppingListItem(id, checked);
  revalidateShoppingPaths();
  return { ok: true };
}

export async function removeShoppingItem(formData: FormData): Promise<ShoppingActionResult> {
  if (!(await requireSession())) return { ok: false, error: "Not signed in." };

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "Invalid item." };
  }

  deleteShoppingListItem(id);
  revalidateShoppingPaths();
  return { ok: true };
}

export async function syncShoppingFromMeals(): Promise<ShoppingActionResult> {
  if (!(await requireSession())) return { ok: false, error: "Not signed in." };

  const added = syncShoppingListFromUpcomingMeals();
  revalidateShoppingPaths();
  return { ok: true, added };
}
