"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getChoresForUserOnDate } from "@/lib/chores";
import { getTodayDateString } from "@/lib/date";
import { db } from "@/lib/db";
import { choreCompletions, chores } from "@/lib/db/schema";
import { isChoreDueOnDate } from "@/lib/chore-schedule";
import { announceAllChoresDone, announceLevelUp } from "@/lib/discord-chores";
import { getUserXpProgress } from "@/lib/progress";
import { getSession } from "@/lib/session";
import { sumXp } from "@/lib/xp";

export async function toggleChore(choreId: number, date?: string) {
  const session = await getSession();
  if (!session) return;

  const completedDate = date ?? getTodayDateString();
  const chore = db.select().from(chores).where(eq(chores.id, choreId)).get();
  if (
    !chore ||
    chore.username !== session.username ||
    !isChoreDueOnDate(chore, completedDate)
  ) {
    return;
  }

  const existing = db
    .select()
    .from(choreCompletions)
    .where(
      and(
        eq(choreCompletions.choreId, choreId),
        eq(choreCompletions.completedDate, completedDate),
      ),
    )
    .get();

  const before = getChoresForUserOnDate(session.username, completedDate);
  const allDoneBefore =
    before.length > 0 && before.every((item) => item.completedToday);
  const progressBefore = existing ? null : getUserXpProgress(session.username);

  if (existing) {
    db.delete(choreCompletions)
      .where(eq(choreCompletions.id, existing.id))
      .run();
  } else {
    db.insert(choreCompletions)
      .values({
        choreId,
        completedDate,
        effortScore: chore.effortScore,
      })
      .run();
  }

  revalidatePath("/");
  revalidatePath("/calendar");

  if (existing) return;

  const progressAfter = getUserXpProgress(session.username);
  if (
    progressBefore &&
    progressAfter.level > progressBefore.level
  ) {
    await announceLevelUp({
      username: session.username,
      fromLevel: progressBefore.level,
      toLevel: progressAfter.level,
      xp: progressAfter.xp,
    });
  }

  if (allDoneBefore) return;

  const after = getChoresForUserOnDate(session.username, completedDate);
  const allDoneAfter =
    after.length > 0 && after.every((item) => item.completedToday);
  if (!allDoneAfter) return;

  const xpGained = sumXp(after.map((item) => item.effortScore));
  const isToday = completedDate === getTodayDateString();
  await announceAllChoresDone({
    username: session.username,
    date: completedDate,
    choreCount: after.length,
    xpGained,
    level: progressAfter.level,
    isToday,
  });
}
