"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  type ActivitySetting,
  type ActivityTimeOfDay,
  type ActivityWith,
  type EventCalendar,
  type EventReminder,
  activities,
  chores,
  events,
  notes,
} from "@/lib/db/schema";
import { db } from "@/lib/db";
import { normalizeActivityIcon } from "@/lib/activity-icons";
import { upsertChoreTemplate, choreTitleNeedsGoodWeather } from "@/lib/chore-templates";
import { addRecipeIngredientsForChore } from "@/lib/shopping-list";
import { getRecipeById } from "@/lib/recipes";
import { getSession } from "@/lib/session";

export type QuickAddResult = { ok: true } | { ok: false; error: string };

async function requireSession(): Promise<boolean> {
  return Boolean(await getSession());
}

function getMaxSortOrder() {
  const row = db
    .select({ max: sql<number>`coalesce(max(${chores.sortOrder}), -1)` })
    .from(chores)
    .get();
  return (row?.max ?? -1) + 1;
}

export async function createChore(formData: FormData): Promise<QuickAddResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  const title = String(formData.get("title") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const dates = formData
    .getAll("dates")
    .map((value) => String(value).trim())
    .filter(Boolean);
  const effortScore = Number(formData.get("effortScore") ?? 3);
  const recipeIdRaw = String(formData.get("recipeId") ?? "").trim();
  const recipeId = recipeIdRaw ? Number(recipeIdRaw) : null;

  if (!title || !username || dates.length === 0) {
    return { ok: false, error: "Fill in all required fields and pick at least one day." };
  }

  const recipe = recipeId ? getRecipeById(recipeId) : null;
  const score = recipe
    ? recipe.effortScore
    : Number.isFinite(effortScore)
      ? effortScore
      : 3;
  const needsGoodWeather = choreTitleNeedsGoodWeather(title);

  upsertChoreTemplate(title, score);

  for (const firstDate of dates) {
    const result = db
      .insert(chores)
      .values({
        title,
        username,
        firstDate,
        repeat: "none",
        effortScore: score,
        needsGoodWeather: needsGoodWeather ? 1 : 0,
        recipeId: recipe?.id ?? null,
        sortOrder: getMaxSortOrder(),
      })
      .run();

    if (recipe) {
      addRecipeIngredientsForChore(
        Number(result.lastInsertRowid),
        recipe.id,
        firstDate,
      );
    }
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/shopping");
  return { ok: true };
}

export async function createActivity(
  formData: FormData,
): Promise<QuickAddResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  const title = String(formData.get("title") ?? "").trim();
  const dates = formData
    .getAll("dates")
    .map((value) => String(value).trim())
    .filter(Boolean);
  const singleDate = String(formData.get("date") ?? "").trim();
  const resolvedDates = dates.length > 0 ? dates : singleDate ? [singleDate] : [];
  const time = String(formData.get("time") ?? "").trim() || null;
  const setting = String(formData.get("setting") ?? "at_home").trim() as ActivitySetting;
  const timeOfDay = String(formData.get("timeOfDay") ?? "night").trim() as ActivityTimeOfDay;
  const priceLevel = Number(formData.get("priceLevel") ?? 2);
  const withWhom = String(formData.get("withWhom") ?? "").trim() as ActivityWith;
  const notesText = String(formData.get("notes") ?? "").trim() || null;
  const icon = normalizeActivityIcon(String(formData.get("icon") ?? ""));

  if (!title || resolvedDates.length === 0 || !withWhom) {
    return { ok: false, error: "Fill in all required fields and pick at least one day." };
  }

  if (!["at_home", "outdoors"].includes(setting)) {
    return { ok: false, error: "Pick at home or outdoors." };
  }

  if (!["day", "night"].includes(timeOfDay)) {
    return { ok: false, error: "Pick day or night." };
  }

  const score = Number.isFinite(priceLevel)
    ? Math.min(Math.max(Math.round(priceLevel), 1), 3)
    : 2;

  const createdAt = new Date().toISOString();

  for (const date of resolvedDates) {
    db.insert(activities)
      .values({
        title,
        icon,
        date,
        time,
        setting,
        timeOfDay,
        priceLevel: score,
        withWhom,
        notes: notesText,
        createdAt,
      })
      .run();
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function createEvent(formData: FormData): Promise<QuickAddResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const time = String(formData.get("time") ?? "").trim() || null;
  const calendar = String(formData.get("calendar") ?? "").trim() as EventCalendar;
  const reminder = String(formData.get("reminder") ?? "none").trim() as EventReminder;

  if (!title || !date || !calendar) {
    return { ok: false, error: "Fill in all required fields." };
  }

  db.insert(events)
    .values({
      title,
      date,
      time,
      calendar,
      reminder,
      createdAt: new Date().toISOString(),
    })
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function createNote(formData: FormData): Promise<QuickAddResult> {
  if (!(await requireSession())) {
    return { ok: false, error: "Not signed in." };
  }
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const tags = String(formData.get("tags") ?? "").trim() || null;

  if (!title || !body) {
    return { ok: false, error: "Fill in title and note." };
  }

  db.insert(notes)
    .values({
      title,
      body,
      tags,
      createdAt: new Date().toISOString(),
    })
    .run();

  revalidatePath("/");
  return { ok: true };
}
