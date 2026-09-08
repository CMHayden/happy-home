import "server-only";
import { and, eq, gte, lte } from "drizzle-orm";
import { getTodayDateString, getWeekRangeForDate } from "@/lib/date";
import { db } from "@/lib/db";
import { choreCompletions, chores, users } from "@/lib/db/schema";
import { levelFromXp, xpForEffort, type XpProgress } from "@/lib/xp";

export type UserXpProgress = XpProgress & {
  username: string;
  weekXp: number;
};

function completionsForUser(username?: string) {
  const rows = db
    .select({
      username: chores.username,
      effortScore: choreCompletions.effortScore,
      completedDate: choreCompletions.completedDate,
    })
    .from(choreCompletions)
    .innerJoin(chores, eq(choreCompletions.choreId, chores.id))
    .all();

  if (!username) return rows;
  return rows.filter(
    (row) => row.username.toLowerCase() === username.toLowerCase(),
  );
}

export function getUserXpProgress(username: string): UserXpProgress {
  const { weekStart, weekEnd } = getWeekRangeForDate(getTodayDateString());
  const rows = completionsForUser(username);
  const xp = rows.reduce((total, row) => total + xpForEffort(row.effortScore), 0);
  const weekXp = rows
    .filter((row) => row.completedDate >= weekStart && row.completedDate <= weekEnd)
    .reduce((total, row) => total + xpForEffort(row.effortScore), 0);

  return {
    username,
    weekXp,
    ...levelFromXp(xp),
  };
}

export function getHouseholdXpProgress(): UserXpProgress[] {
  const { weekStart, weekEnd } = getWeekRangeForDate(getTodayDateString());
  const allUsers = db.select({ username: users.username }).from(users).all();
  const rows = completionsForUser();

  return allUsers
    .map((user) => {
      const theirs = rows.filter((row) => row.username === user.username);
      const xp = theirs.reduce((total, row) => total + xpForEffort(row.effortScore), 0);
      const weekXp = theirs
        .filter(
          (row) => row.completedDate >= weekStart && row.completedDate <= weekEnd,
        )
        .reduce((total, row) => total + xpForEffort(row.effortScore), 0);

      return {
        username: user.username,
        weekXp,
        ...levelFromXp(xp),
      };
    })
    .sort((a, b) => b.xp - a.xp || a.username.localeCompare(b.username));
}

export function getWeekXpTotals(date = getTodayDateString()) {
  const { weekStart, weekEnd } = getWeekRangeForDate(date);
  const rows = db
    .select({
      username: chores.username,
      effortScore: choreCompletions.effortScore,
    })
    .from(choreCompletions)
    .innerJoin(chores, eq(choreCompletions.choreId, chores.id))
    .where(
      and(
        gte(choreCompletions.completedDate, weekStart),
        lte(choreCompletions.completedDate, weekEnd),
      ),
    )
    .all();

  const totals = new Map<string, number>();
  for (const row of rows) {
    totals.set(row.username, (totals.get(row.username) ?? 0) + xpForEffort(row.effortScore));
  }

  const allUsers = db.select({ username: users.username }).from(users).all();
  return allUsers
    .map((user) => ({
      username: user.username,
      xp: totals.get(user.username) ?? 0,
    }))
    .sort((a, b) => b.xp - a.xp || a.username.localeCompare(b.username));
}
