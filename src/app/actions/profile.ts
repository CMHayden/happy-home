"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { parseDiscordId, updateDiscordId } from "@/lib/users";

export type ProfileActionResult = { ok: true } | { ok: false; error: string };

export async function saveDiscordId(formData: FormData): Promise<ProfileActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Not signed in." };

  const parsed = parseDiscordId(String(formData.get("discordId") ?? ""));
  if (parsed === null) {
    return {
      ok: false,
      error: "Use your Discord user ID (right-click your name → Copy User ID).",
    };
  }

  updateDiscordId(session.username, parsed || null);
  revalidatePath("/profile");
  return { ok: true };
}
