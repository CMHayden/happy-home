import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { events } from "@/lib/db/schema";

export type Event = {
  id: number;
  title: string;
  date: string;
  time: string | null;
  calendar: string;
};

export function getEventsForDate(date: string): Event[] {
  return db
    .select({
      id: events.id,
      title: events.title,
      date: events.date,
      time: events.time,
      calendar: events.calendar,
    })
    .from(events)
    .where(eq(events.date, date))
    .orderBy(asc(events.time), asc(events.title))
    .all();
}
