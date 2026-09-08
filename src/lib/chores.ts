import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { isChoreDueOnDate } from "@/lib/chore-schedule";
import {
  formatWeekdayShort,
  getTodayDateString,
  getWeekDays,
  getWeekRangeForDate,
} from "@/lib/date";
import { db } from "@/lib/db";
import { choreCompletions, chores } from "@/lib/db/schema";

export type TodayChore = {
  id: number;
  title: string;
  username: string;
  repeat: string;
  effortScore: number;
  completedToday: boolean;
};

export function getTodayChores(username: string): TodayChore[] {
  return getChoresForUserOnDate(username, getTodayDateString());
}

export function getChoresForUserOnDate(
  username: string,
  date: string,
): TodayChore[] {
  const userChores = db
    .select()
    .from(chores)
    .where(eq(chores.username, username))
    .orderBy(asc(chores.sortOrder))
    .all();

  const due = userChores.filter((chore) => isChoreDueOnDate(chore, date));

  const completions = db
    .select()
    .from(choreCompletions)
    .where(eq(choreCompletions.completedDate, date))
    .all();

  const completedIds = new Set(completions.map((c) => c.choreId));

  return due.map((chore) => ({
    id: chore.id,
    title: chore.title,
    username: chore.username,
    repeat: chore.repeat,
    effortScore: chore.effortScore,
    completedToday: completedIds.has(chore.id),
  }));
}

export type WeekdayTaskCount = {
  date: string;
  label: string;
  done: number;
  remaining: number;
  total: number;
  isToday: boolean;
};

export function getWeekdayTaskCounts(username: string): WeekdayTaskCount[] {
  const today = getTodayDateString();
  const { weekStart } = getWeekRangeForDate(today);
  const weekdays = getWeekDays(weekStart).slice(0, 5);

  const userChores = db
    .select()
    .from(chores)
    .where(eq(chores.username, username))
    .all();

  const completions = db
    .select()
    .from(choreCompletions)
    .where(inArray(choreCompletions.completedDate, weekdays))
    .all();

  const completedByDate = new Map<string, Set<number>>();
  for (const date of weekdays) {
    completedByDate.set(date, new Set());
  }
  for (const completion of completions) {
    completedByDate.get(completion.completedDate)?.add(completion.choreId);
  }

  return weekdays.map((date) => {
    const due = userChores.filter((chore) => isChoreDueOnDate(chore, date));
    const completedIds = completedByDate.get(date) ?? new Set<number>();
    const done = due.filter((chore) => completedIds.has(chore.id)).length;
    const total = due.length;
    return {
      date,
      label: formatWeekdayShort(date),
      done,
      remaining: total - done,
      total,
      isToday: date === today,
    };
  });
}

export function getTodayEffortTotal(username: string): number {
  const today = getTodayDateString();
  const userChoreIds = new Set(
    db
      .select({ id: chores.id })
      .from(chores)
      .where(eq(chores.username, username))
      .all()
      .map((chore) => chore.id),
  );

  return db
    .select()
    .from(choreCompletions)
    .where(eq(choreCompletions.completedDate, today))
    .all()
    .filter((completion) => userChoreIds.has(completion.choreId))
    .reduce((sum, completion) => sum + completion.effortScore, 0);
}
