import "server-only";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { getTodayDateString, getWeekRangeForDate, isSundayInPerth } from "@/lib/date";
import { db } from "@/lib/db";
import {
  choreCompletions,
  chores,
  users,
  weeklyScores,
} from "@/lib/db/schema";

export type WeeklyScore = {
  username: string;
  weekStart: string;
  weekEnd: string;
  points: number;
  savedAt: string;
};

export type ArchiveResult =
  | { ok: true; weekStart: string; weekEnd: string; scores: WeeklyScore[] }
  | { ok: false; reason: string };

function getPointsByUserForWeek(weekStart: string, weekEnd: string) {
  const completionTotals = db
    .select({
      username: chores.username,
      points: sql<number>`coalesce(sum(${choreCompletions.effortScore}), 0)`.mapWith(
        Number,
      ),
    })
    .from(choreCompletions)
    .innerJoin(chores, eq(choreCompletions.choreId, chores.id))
    .where(
      and(
        gte(choreCompletions.completedDate, weekStart),
        lte(choreCompletions.completedDate, weekEnd),
      ),
    )
    .groupBy(chores.username)
    .all();

  const totalsByUser = new Map(
    completionTotals.map((row) => [row.username, row.points]),
  );

  const allUsers = db.select({ username: users.username }).from(users).all();

  return allUsers.map((user) => ({
    username: user.username,
    points: totalsByUser.get(user.username) ?? 0,
  }));
}

export function archiveWeeklyPoints(options?: {
  date?: string;
  force?: boolean;
}): ArchiveResult {
  const date = options?.date ?? getTodayDateString();

  if (!options?.force && !isSundayInPerth(new Date(`${date}T12:00:00`))) {
    return {
      ok: false,
      reason: "Weekly points are archived on Sunday night (Perth time). Use --force to override.",
    };
  }

  const { weekStart, weekEnd } = getWeekRangeForDate(date);
  const savedAt = new Date().toISOString();
  const userPoints = getPointsByUserForWeek(weekStart, weekEnd);

  const scores: WeeklyScore[] = userPoints.map((row) => {
    db.insert(weeklyScores)
      .values({
        username: row.username,
        weekStart,
        weekEnd,
        points: row.points,
        savedAt,
      })
      .onConflictDoUpdate({
        target: [weeklyScores.username, weeklyScores.weekStart],
        set: {
          weekEnd,
          points: row.points,
          savedAt,
        },
      })
      .run();

    return {
      username: row.username,
      weekStart,
      weekEnd,
      points: row.points,
      savedAt,
    };
  });

  return { ok: true, weekStart, weekEnd, scores };
}

export function getWeeklyScoresForUser(username: string) {
  return db
    .select()
    .from(weeklyScores)
    .where(eq(weeklyScores.username, username))
    .orderBy(weeklyScores.weekStart)
    .all();
}

export function getCurrentWeekPoints() {
  const today = getTodayDateString();
  const { weekStart, weekEnd } = getWeekRangeForDate(today);
  return getPointsByUserForWeek(weekStart, weekEnd);
}

export function getArchivedWeekCount() {
  const rows = db
    .select({ weekStart: weeklyScores.weekStart })
    .from(weeklyScores)
    .all();
  return new Set(rows.map((row) => row.weekStart)).size;
}
