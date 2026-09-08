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

export function AdminManage({ data }: AdminManageProps) {
  const usernames = data.users.map((user) => user.username);

  return (
    <div className="flex flex-col gap-5">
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
