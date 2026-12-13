import "server-only";
import path from "node:path";
import { asc } from "drizzle-orm";
import { getCalendarDayRange } from "@/lib/calendar";
import { addDays, getTodayDateString } from "@/lib/date";
import { db } from "@/lib/db";
import {
  activities,
  activityIdeas,
  choreCompletions,
  chores,
  events,
  notes,
  users,
  weeklyScores,
} from "@/lib/db/schema";
import { getUsernames } from "@/lib/users";
import { getWallpageData } from "@/lib/wallpage";
import { getWeatherForBullCreek, getWeekForecast } from "@/lib/weather";

export type AdminData = {
  generatedAt: string;
  meta: {
    nodeEnv: string;
    databasePath: string;
    userCount: number;
    today: string;
  };
  users: Array<{ id: number; username: string; password: string }>;
  chores: (typeof chores.$inferSelect)[];
  choreCompletions: (typeof choreCompletions.$inferSelect)[];
  weeklyScores: (typeof weeklyScores.$inferSelect)[];
  activities: (typeof activities.$inferSelect)[];
  events: (typeof events.$inferSelect)[];
  notes: (typeof notes.$inferSelect)[];
  activityIdeas: (typeof activityIdeas.$inferSelect)[];
  weather: Awaited<ReturnType<typeof getWeatherForBullCreek>>;
  weekForecast: Awaited<ReturnType<typeof getWeekForecast>>;
  calendar: Awaited<ReturnType<typeof getCalendarDayRange>>;
  wallpage: Awaited<ReturnType<typeof getWallpageData>>;
};

export async function getAdminData(): Promise<AdminData> {
  const today = getTodayDateString();
  const usernames = getUsernames();
  const primaryUser = usernames[0] ?? "household";
  const dbPath = process.env.DATABASE_URL ?? "./data/happy-house.db";

  const [
    allUsers,
    allChores,
    allCompletions,
    allWeeklyScores,
    allActivities,
    allEvents,
    allNotes,
    allIdeas,
    weather,
    weekForecast,
    calendar,
    wallpage,
  ] = await Promise.all([
    Promise.resolve(db.select().from(users).orderBy(asc(users.username)).all()),
    Promise.resolve(db.select().from(chores).orderBy(asc(chores.sortOrder)).all()),
    Promise.resolve(
      db
        .select()
        .from(choreCompletions)
        .orderBy(asc(choreCompletions.completedDate))
        .all(),
    ),
    Promise.resolve(
      db
        .select()
        .from(weeklyScores)
        .orderBy(asc(weeklyScores.weekStart))
        .all(),
    ),
    Promise.resolve(
      db.select().from(activities).orderBy(asc(activities.date)).all(),
    ),
    Promise.resolve(db.select().from(events).orderBy(asc(events.date)).all()),
    Promise.resolve(db.select().from(notes).orderBy(asc(notes.createdAt)).all()),
    Promise.resolve(
      db.select().from(activityIdeas).orderBy(asc(activityIdeas.title)).all(),
    ),
    getWeatherForBullCreek(),
    getWeekForecast(today, addDays(today, 6)),
    // 7 past days + today + 13 ahead — for fixing erroneous chore todos
    getCalendarDayRange(addDays(today, -7), primaryUser, 21),
    getWallpageData(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    meta: {
      nodeEnv: process.env.NODE_ENV ?? "development",
      databasePath: path.basename(dbPath),
      userCount: allUsers.length,
      today,
    },
    users: allUsers.map((user) => ({
      id: user.id,
      username: user.username,
      password: "[redacted]",
    })),
    chores: allChores,
    choreCompletions: allCompletions,
    weeklyScores: allWeeklyScores,
    activities: allActivities,
    events: allEvents,
    notes: allNotes,
    activityIdeas: allIdeas,
    weather,
    weekForecast,
    calendar,
    wallpage,
  };
}
