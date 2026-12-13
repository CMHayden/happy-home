"use client";

import {
  adminCreateActivity,
  adminCreateActivityIdea,
  adminCreateChore,
  adminCreateChoreCompletion,
  adminCreateEvent,
  adminCreateNote,
  adminCreateUser,
  adminCreateWeeklyScore,
  adminDeleteActivity,
  adminDeleteActivityIdea,
  adminDeleteChore,
  adminDeleteChoreCompletion,
  adminDeleteEvent,
  adminDeleteNote,
  adminDeleteUser,
  adminDeleteWeeklyScore,
} from "@/app/actions/admin";
import type { AdminData } from "@/lib/admin";
import {
  activityWithValues,
  choreRepeatValues,
  eventCalendarValues,
  eventReminderValues,
} from "@/lib/db/schema";
import {
  AdminField,
  AdminForm,
  AdminSection,
  AdminTable,
  inputClass,
} from "./admin-ui";
import { AdminDeleteForm } from "./delete-button";

type AdminManageProps = {
  data: AdminData;
};

type DayChoreRow = {
  choreId: number;
  title: string;
  username: string;
  repeat: string;
  firstDate: string | null;
  completed: boolean;
  completionId: number | null;
  onSchedule: boolean;
};

function choresForAdminDay(
  date: string,
  data: AdminData,
  choreById: Map<number, AdminData["chores"][number]>,
): DayChoreRow[] {
  const byChoreId = new Map<number, DayChoreRow>();

  for (const chore of data.calendar.days.find((day) => day.date === date)
    ?.chores ?? []) {
    const record = choreById.get(chore.id);
    byChoreId.set(chore.id, {
      choreId: chore.id,
      title: chore.title,
      username: chore.username,
      repeat: record?.repeat ?? "none",
      firstDate: record?.firstDate ?? null,
      completed: chore.completed,
      completionId: null,
      onSchedule: true,
    });
  }

  for (const completion of data.choreCompletions) {
    if (completion.completedDate !== date) continue;
    const record = choreById.get(completion.choreId);
    const existing = byChoreId.get(completion.choreId);
    if (existing) {
      existing.completed = true;
      existing.completionId = completion.id;
      continue;
    }
    byChoreId.set(completion.choreId, {
      choreId: completion.choreId,
      title: record?.title ?? `Chore #${completion.choreId}`,
      username: record?.username ?? "?",
      repeat: record?.repeat ?? "none",
      firstDate: record?.firstDate ?? null,
      completed: true,
      completionId: completion.id,
      onSchedule: false,
    });
  }

  return [...byChoreId.values()].sort((a, b) =>
    a.title.localeCompare(b.title),
  );
}

export function AdminManage({ data }: AdminManageProps) {
  const usernames = data.users.map((user) => user.username);
  const choreById = new Map(data.chores.map((chore) => [chore.id, chore]));
  const dayChoreRows = data.calendar.days.map((day) => ({
    day,
    chores: choresForAdminDay(day.date, data, choreById),
  }));
  const choresDueCount = dayChoreRows.reduce(
    (sum, row) => sum + row.chores.length,
    0,
  );

  return (
    <div className="flex flex-col gap-5">
      <AdminSection title="Chores by day" count={choresDueCount}>
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink/70">
            Past week through the next two weeks ({data.calendar.days.length}{" "}
            days), including completed. Delete chore removes all repeats; undo
            clears that day&apos;s completion only.
          </p>
          {dayChoreRows.map(({ day, chores }) => {
            const isPast = day.date < data.meta.today;
            return (
            <div
              key={day.date}
              className={`rounded-md border-2 border-ink p-3 ${
                day.isToday
                  ? "bg-lavender-light"
                  : isPast
                    ? "bg-surface opacity-80"
                    : "bg-surface"
              }`}
            >
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-extrabold tracking-wide text-ink uppercase">
                  {day.label}
                  {day.isToday ? (
                    <span className="ml-2 text-xs font-extrabold text-ink/50 normal-case">
                      today
                    </span>
                  ) : isPast ? (
                    <span className="ml-2 text-xs font-extrabold text-ink/45 normal-case">
                      past
                    </span>
                  ) : null}
                </h3>
                <span className="text-xs font-semibold text-ink/50">
                  {day.date}
                </span>
              </div>
              {chores.length === 0 ? (
                <p className="text-sm font-semibold text-ink/50">No chores</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {chores.map((chore) => (
                      <li
                        key={`${day.date}-${chore.choreId}`}
                        className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-2 first:border-t-0 first:pt-0"
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold text-ink ${
                              chore.completed ? "line-through opacity-70" : ""
                            }`}
                          >
                            {chore.title}
                            {chore.completed ? (
                              <span className="ml-2 text-xs font-semibold text-ink/45 no-underline">
                                done
                              </span>
                            ) : null}
                            {!chore.onSchedule ? (
                              <span className="ml-2 text-xs font-semibold text-ink/45 no-underline">
                                off schedule
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs font-semibold text-ink/55">
                            {chore.username} · {chore.repeat}
                            {chore.firstDate ? ` · from ${chore.firstDate}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {chore.completionId != null ? (
                            <AdminDeleteForm
                              action={adminDeleteChoreCompletion}
                              id={chore.completionId}
                              label="Undo"
                              tone="muted"
                              confirmMessage={`Undo completion of "${chore.title}" on ${day.date}?`}
                            />
                          ) : null}
                          <AdminDeleteForm
                            action={adminDeleteChore}
                            id={chore.choreId}
                            confirmMessage={`Delete chore "${chore.title}" (${chore.repeat})? This removes all occurrences.`}
                          />
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </div>
            );
          })}
        </div>
      </AdminSection>

      <AdminSection
        title="Users"
        count={data.users.length}
        addForm={
          <AdminForm action={adminCreateUser}>
            <AdminField label="Username">
              <input name="username" required className={inputClass} />
            </AdminField>
            <AdminField label="Password">
              <input name="password" type="password" required className={inputClass} />
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Username", ""]}
          rows={data.users.map((user) => [
            user.id,
            user.username,
            <AdminDeleteForm
              key={user.id}
              action={adminDeleteUser}
              id={user.id}
              confirmMessage={`Delete user "${user.username}"?`}
            />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Chores"
        count={data.chores.length}
        addForm={
          <AdminForm action={adminCreateChore}>
            <AdminField label="Title">
              <input name="title" required className={inputClass} />
            </AdminField>
            <AdminField label="Username">
              <select name="username" required className={inputClass} defaultValue={usernames[0]}>
                {usernames.map((username) => (
                  <option key={username} value={username}>
                    {username}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="First date">
              <input
                name="firstDate"
                type="date"
                required
                defaultValue={data.meta.today}
                className={inputClass}
              />
            </AdminField>
            <AdminField label="Repeat">
              <select name="repeat" required className={inputClass} defaultValue="weekly">
                {choreRepeatValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Effort">
              <input
                name="effortScore"
                type="number"
                min={1}
                max={5}
                defaultValue={3}
                className={inputClass}
              />
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Title", "User", "Repeat", "First date", ""]}
          rows={data.chores.map((chore) => [
            chore.id,
            chore.title,
            chore.username,
            chore.repeat,
            chore.firstDate,
            <AdminDeleteForm key={chore.id} action={adminDeleteChore} id={chore.id} />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Chore completions"
        count={data.choreCompletions.length}
        addForm={
          <AdminForm action={adminCreateChoreCompletion}>
            <AdminField label="Chore">
              <select name="choreId" required className={inputClass}>
                {data.chores.map((chore) => (
                  <option key={chore.id} value={chore.id}>
                    {chore.id} · {chore.title}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Completed date">
              <input
                name="completedDate"
                type="date"
                required
                defaultValue={data.meta.today}
                className={inputClass}
              />
            </AdminField>
            <AdminField label="Effort">
              <input
                name="effortScore"
                type="number"
                min={1}
                max={5}
                defaultValue={3}
                className={inputClass}
              />
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Chore", "Date", "Effort", ""]}
          rows={data.choreCompletions.map((completion) => [
            completion.id,
            completion.choreId,
            completion.completedDate,
            completion.effortScore,
            <AdminDeleteForm
              key={completion.id}
              action={adminDeleteChoreCompletion}
              id={completion.id}
            />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Weekly scores"
        count={data.weeklyScores.length}
        addForm={
          <AdminForm action={adminCreateWeeklyScore}>
            <AdminField label="Username">
              <select name="username" required className={inputClass} defaultValue={usernames[0]}>
                {usernames.map((username) => (
                  <option key={username} value={username}>
                    {username}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Week start">
              <input name="weekStart" type="date" required className={inputClass} />
            </AdminField>
            <AdminField label="Week end">
              <input name="weekEnd" type="date" required className={inputClass} />
            </AdminField>
            <AdminField label="Points">
              <input name="points" type="number" min={0} defaultValue={0} className={inputClass} />
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "User", "Week", "Points", ""]}
          rows={data.weeklyScores.map((score) => [
            score.id,
            score.username,
            `${score.weekStart} → ${score.weekEnd}`,
            score.points,
            <AdminDeleteForm key={score.id} action={adminDeleteWeeklyScore} id={score.id} />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Activities"
        count={data.activities.length}
        addForm={
          <AdminForm action={adminCreateActivity}>
            <AdminField label="Title">
              <input name="title" required className={inputClass} />
            </AdminField>
            <AdminField label="Icon">
              <input name="icon" defaultValue="✨" className={inputClass} />
            </AdminField>
            <AdminField label="Date">
              <input
                name="date"
                type="date"
                required
                defaultValue={data.meta.today}
                className={inputClass}
              />
            </AdminField>
            <AdminField label="Time">
              <input name="time" type="time" className={inputClass} />
            </AdminField>
            <AdminField label="With">
              <select name="withWhom" required className={inputClass} defaultValue="just_us">
                {activityWithValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Notes">
              <input name="notes" className={inputClass} />
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Title", "Date", "Time", "With", ""]}
          rows={data.activities.map((activity) => [
            activity.id,
            `${activity.icon} ${activity.title}`,
            activity.date,
            activity.time ?? "—",
            activity.withWhom,
            <AdminDeleteForm key={activity.id} action={adminDeleteActivity} id={activity.id} />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Events"
        count={data.events.length}
        addForm={
          <AdminForm action={adminCreateEvent}>
            <AdminField label="Title">
              <input name="title" required className={inputClass} />
            </AdminField>
            <AdminField label="Date">
              <input
                name="date"
                type="date"
                required
                defaultValue={data.meta.today}
                className={inputClass}
              />
            </AdminField>
            <AdminField label="Time">
              <input name="time" type="time" className={inputClass} />
            </AdminField>
            <AdminField label="Calendar">
              <select name="calendar" required className={inputClass} defaultValue="household">
                {eventCalendarValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Reminder">
              <select name="reminder" className={inputClass} defaultValue="none">
                {eventReminderValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Title", "Date", "Time", "Calendar", ""]}
          rows={data.events.map((event) => [
            event.id,
            event.title,
            event.date,
            event.time ?? "—",
            event.calendar,
            <AdminDeleteForm key={event.id} action={adminDeleteEvent} id={event.id} />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Notes"
        count={data.notes.length}
        addForm={
          <AdminForm action={adminCreateNote}>
            <AdminField label="Title">
              <input name="title" required className={inputClass} />
            </AdminField>
            <AdminField label="Body">
              <textarea name="body" required rows={3} className={inputClass} />
            </AdminField>
            <AdminField label="Tags">
              <input name="tags" className={inputClass} />
            </AdminField>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Title", "Body", "Tags", ""]}
          rows={data.notes.map((note) => [
            note.id,
            note.title,
            <span key={`${note.id}-body`} className="line-clamp-2 max-w-xs">
              {note.body}
            </span>,
            note.tags ?? "—",
            <AdminDeleteForm key={note.id} action={adminDeleteNote} id={note.id} />,
          ])}
        />
      </AdminSection>

      <AdminSection
        title="Activity ideas"
        count={data.activityIdeas.length}
        addForm={
          <AdminForm action={adminCreateActivityIdea}>
            <AdminField label="Title">
              <input name="title" required className={inputClass} />
            </AdminField>
            <AdminField label="Icon">
              <input name="icon" defaultValue="videogame" className={inputClass} />
            </AdminField>
            <AdminField label="Price level">
              <input
                name="priceLevel"
                type="number"
                min={1}
                max={3}
                defaultValue={1}
                className={inputClass}
              />
            </AdminField>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="atHome" defaultChecked />
              At home
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="outdoors" />
              Outdoors
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="day" defaultChecked />
              Day
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="night" defaultChecked />
              Night
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="needsGoodWeather" />
              Good weather
            </label>
          </AdminForm>
        }
      >
        <AdminTable
          headers={["ID", "Title", "Where", "When", "Price", "Weather", "Icon", ""]}
          rows={data.activityIdeas.map((idea) => [
            idea.id,
            idea.title,
            [idea.atHome ? "home" : null, idea.outdoors ? "out" : null]
              .filter(Boolean)
              .join(" / "),
            [idea.day ? "day" : null, idea.night ? "night" : null]
              .filter(Boolean)
              .join(" / "),
            idea.priceLevel,
            idea.needsGoodWeather ? "yes" : "",
            idea.icon,
            <AdminDeleteForm
              key={idea.id}
              action={adminDeleteActivityIdea}
              id={idea.id}
            />,
          ])}
        />
      </AdminSection>
    </div>
  );
}
