"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { normalizeActivityIcon } from "@/lib/activity-icons";
import { db } from "@/lib/db";
import {
  type ActivityWith,
  type ChoreRepeat,
  type EventCalendar,
  type EventReminder,
  activities,
  activityIdeas,
  choreCompletions,
  chores,
  events,
  notes,
  users,
  weeklyScores,
} from "@/lib/db/schema";
import { getSession } from "@/lib/session";

export type AdminActionResult = { ok: true } | { ok: false; error: string };

async function requireAdmin() {
  const session = await getSession();
  if (!session) return null;
  return session;
}

function revalidateAdminPaths() {
  for (const path of ["/admin", "/", "/calendar", "/activities", "/wallpage"]) {
    revalidatePath(path);
  }
}

function getMaxChoreSortOrder() {
  const row = db
    .select({ max: sql<number>`coalesce(max(${chores.sortOrder}), -1)` })
    .from(chores)
    .get();
  return (row?.max ?? -1) + 1;
}

function parseId(value: FormDataEntryValue | null, label = "id") {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false as const, error: `Invalid ${label}.` };
  }
  return { ok: true as const, id };
}

export async function adminCreateUser(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) {
    return { ok: false, error: "Username and password are required." };
  }

  try {
    const { hashPassword } = await import("@/lib/passwords");
    db.insert(users).values({ username, password: hashPassword(password) }).run();
  } catch {
    return { ok: false, error: "Could not create user. Username may already exist." };
  }

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteUser(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "user id");
  if (!parsed.ok) return parsed;

  db.delete(users).where(eq(users.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateChore(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const title = String(formData.get("title") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const firstDate = String(formData.get("firstDate") ?? "").trim();
  const repeat = String(formData.get("repeat") ?? "").trim() as ChoreRepeat;
  const effortScore = Number(formData.get("effortScore") ?? 3);

  if (!title || !username || !firstDate || !repeat) {
    return { ok: false, error: "Fill in all required chore fields." };
  }

  db.insert(chores)
    .values({
      title,
      username,
      firstDate,
      repeat,
      effortScore: Number.isFinite(effortScore) ? effortScore : 3,
      sortOrder: getMaxChoreSortOrder(),
    })
    .run();

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteChore(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "chore id");
  if (!parsed.ok) return parsed;

  db.delete(chores).where(eq(chores.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateChoreCompletion(
  formData: FormData,
): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("choreId"), "chore id");
  if (!parsed.ok) return parsed;

  const completedDate = String(formData.get("completedDate") ?? "").trim();
  const effortScore = Number(formData.get("effortScore") ?? 3);
  if (!completedDate) {
    return { ok: false, error: "Completion date is required." };
  }

  try {
    db.insert(choreCompletions)
      .values({
        choreId: parsed.id,
        completedDate,
        effortScore: Number.isFinite(effortScore) ? effortScore : 3,
      })
      .run();
  } catch {
    return { ok: false, error: "Completion already exists for that chore and date." };
  }

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteChoreCompletion(
  formData: FormData,
): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "completion id");
  if (!parsed.ok) return parsed;

  db.delete(choreCompletions).where(eq(choreCompletions.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateWeeklyScore(
  formData: FormData,
): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const username = String(formData.get("username") ?? "").trim();
  const weekStart = String(formData.get("weekStart") ?? "").trim();
  const weekEnd = String(formData.get("weekEnd") ?? "").trim();
  const points = Number(formData.get("points") ?? 0);

  if (!username || !weekStart || !weekEnd) {
    return { ok: false, error: "Fill in all weekly score fields." };
  }

  try {
    db.insert(weeklyScores)
      .values({
        username,
        weekStart,
        weekEnd,
        points: Number.isFinite(points) ? points : 0,
        savedAt: new Date().toISOString(),
      })
      .run();
  } catch {
    return { ok: false, error: "Weekly score already exists for that user and week." };
  }

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteWeeklyScore(
  formData: FormData,
): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "weekly score id");
  if (!parsed.ok) return parsed;

  db.delete(weeklyScores).where(eq(weeklyScores.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateActivity(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const time = String(formData.get("time") ?? "").trim() || null;
  const withWhom = String(formData.get("withWhom") ?? "").trim() as ActivityWith;
  const notesText = String(formData.get("notes") ?? "").trim() || null;
  const icon = normalizeActivityIcon(String(formData.get("icon") ?? ""));

  if (!title || !date || !withWhom) {
    return { ok: false, error: "Fill in all required activity fields." };
  }

  db.insert(activities)
    .values({
      title,
      icon,
      date,
      time,
      withWhom,
      notes: notesText,
      createdAt: new Date().toISOString(),
    })
    .run();

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteActivity(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "activity id");
  if (!parsed.ok) return parsed;

  db.delete(activities).where(eq(activities.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateEvent(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const time = String(formData.get("time") ?? "").trim() || null;
  const calendar = String(formData.get("calendar") ?? "").trim() as EventCalendar;
  const reminder = String(formData.get("reminder") ?? "none").trim() as EventReminder;

  if (!title || !date || !calendar) {
    return { ok: false, error: "Fill in all required event fields." };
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

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteEvent(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "event id");
  if (!parsed.ok) return parsed;

  db.delete(events).where(eq(events.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateNote(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const tags = String(formData.get("tags") ?? "").trim() || null;

  if (!title || !body) {
    return { ok: false, error: "Title and body are required." };
  }

  db.insert(notes)
    .values({
      title,
      body,
      tags,
      createdAt: new Date().toISOString(),
    })
    .run();

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteNote(formData: FormData): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "note id");
  if (!parsed.ok) return parsed;

  db.delete(notes).where(eq(notes.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}

export async function adminCreateActivityIdea(
  formData: FormData,
): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const title = String(formData.get("title") ?? "").trim();
  const atHome = formData.get("atHome") === "on";
  const outdoors = formData.get("outdoors") === "on";
  const day = formData.get("day") === "on";
  const night = formData.get("night") === "on";
  const needsGoodWeather = formData.get("needsGoodWeather") === "on";
  const priceLevel = Number(formData.get("priceLevel") ?? 1);
  const icon = String(formData.get("icon") ?? "videogame").trim() || "videogame";

  if (!title) {
    return { ok: false, error: "Title is required." };
  }

  const category = atHome && !outdoors ? "at_home" : outdoors && !atHome ? "outdoor" : "indoor";

  db.insert(activityIdeas)
    .values({
      title,
      category,
      atHome: atHome ? 1 : 0,
      outdoors: outdoors ? 1 : 0,
      day: day ? 1 : 0,
      night: night ? 1 : 0,
      needsGoodWeather: needsGoodWeather ? 1 : 0,
      priceLevel: Number.isFinite(priceLevel) ? priceLevel : 1,
      icon,
      createdAt: new Date().toISOString(),
    })
    .run();

  revalidateAdminPaths();
  return { ok: true };
}

export async function adminDeleteActivityIdea(
  formData: FormData,
): Promise<AdminActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Not signed in." };

  const parsed = parseId(formData.get("id"), "activity idea id");
  if (!parsed.ok) return parsed;

  db.delete(activityIdeas).where(eq(activityIdeas.id, parsed.id)).run();
  revalidateAdminPaths();
  return { ok: true };
}
