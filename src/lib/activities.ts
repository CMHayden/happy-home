import "server-only";
import { asc, eq } from "drizzle-orm";
import { getTodayDateString } from "@/lib/date";
import { db } from "@/lib/db";
import { activities } from "@/lib/db/schema";
import { normalizeActivityIcon } from "@/lib/activity-icons";

import type { ScheduledActivity } from "@/lib/scheduled-activity-types";

export type Activity = ScheduledActivity;

export function getActivitiesForDate(date: string): Activity[] {
  return db
    .select({
      id: activities.id,
      title: activities.title,
      icon: activities.icon,
      date: activities.date,
      time: activities.time,
      setting: activities.setting,
      timeOfDay: activities.timeOfDay,
      priceLevel: activities.priceLevel,
      withWhom: activities.withWhom,
      notes: activities.notes,
    })
    .from(activities)
    .where(eq(activities.date, date))
    .orderBy(asc(activities.time), asc(activities.title))
    .all()
    .map((activity) => ({
      ...activity,
      icon: normalizeActivityIcon(activity.icon),
    }));
}

export function getTonightActivities(): Activity[] {
  return getActivitiesForDate(getTodayDateString());
}
