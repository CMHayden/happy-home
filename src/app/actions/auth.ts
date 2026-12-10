"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { checkPassword, hashPassword } from "@/lib/passwords";
import { createSession, destroySession } from "@/lib/session";

export type LoginState = {
  error?: string;
} | null;

const WEEK = 60 * 60 * 24 * 7;
const MONTH = 60 * 60 * 24 * 30;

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

  if (!user) {
    return { error: "Invalid username or password." };
  }

  const check = checkPassword(password, user.password);
  if (!check.ok) {
    return { error: "Invalid username or password." };
  }

  if (check.needsRehash) {
    db.update(users)
      .set({ password: hashPassword(password) })
      .where(eq(users.id, user.id))
      .run();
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
