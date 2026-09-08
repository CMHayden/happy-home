"use server";

import { eq } from "drizzle-orm";
import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSession, destroySession } from "@/lib/session";

export type LoginState = {
  error?: string;
} | null;

const WEEK = 60 * 60 * 24 * 7;
const MONTH = 60 * 60 * 24 * 30;

function passwordsMatch(provided: string, stored: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(stored);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") === "on";

  if (!username || !password) {
    return { error: "Enter a username and password." };
  }

  const user = db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .get();

  if (!user || !passwordsMatch(password, user.password)) {
    return { error: "Invalid username or password." };
  }

  await createSession(
    { userId: user.id, username: user.username },
    { maxAge: remember ? MONTH : WEEK },
  );
  revalidatePath("/");
  return null;
}

export async function logout() {
  await destroySession();
  revalidatePath("/");
}
