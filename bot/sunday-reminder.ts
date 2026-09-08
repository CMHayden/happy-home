import {
  formatDayOfMonth,
  formatMonthYear,
  getTodayDateString,
  isSundayInPerth,
  getPerthClock,
} from "../src/lib/date";
import { postHouseMessage } from "../src/lib/discord-notify";
import { formatLeaderboard, getWeekPoints } from "./house";
import fs from "node:fs";
import path from "node:path";

const STATE_PATH = path.resolve(
  process.cwd(),
  "data/sunday-chore-reminder.txt",
);

function reminderHour() {
  const hour = Number(process.env.DISCORD_SUNDAY_REMINDER_HOUR ?? 18);
  return Number.isFinite(hour) ? hour : 18;
}

function loadLastSentDate() {
  try {
    return fs.readFileSync(STATE_PATH, "utf8").trim();
  } catch {
    return "";
  }
}

function saveLastSentDate(date: string) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, date, "utf8");
}

function shouldSendReminder() {
  if (!isSundayInPerth()) return false;

  const today = getTodayDateString();
  if (loadLastSentDate() === today) return false;

  const { hour, minute } = getPerthClock();
  const dueHour = reminderHour();
  const minutesNow = hour * 60 + minute;
  const dueMinutes = dueHour * 60;

  return minutesNow >= dueMinutes;
}

function weekLabel(weekStart: string, weekEnd: string) {
  const startDay = formatDayOfMonth(weekStart);
  const endDay = formatDayOfMonth(weekEnd);
  const month = formatMonthYear(weekEnd);
  return `${startDay}–${endDay} ${month}`;
}

async function sendSundayUpdate() {
  const { weekStart, weekEnd, scores } = getWeekPoints();
  const leaderboard = formatLeaderboard(scores);

  await postHouseMessage({
    mentionEveryone: true,
    content:
      "@everyone Time to set up this week's chores — who's doing what, which days, and what's for dinner.\n\nAdd them in Happy House so the week is on the board before Monday.",
    embeds: [
      {
        title: `This week's XP · ${weekLabel(weekStart, weekEnd)}`,
        description: leaderboard,
        color: 0xf4c95d,
      },
    ],
  });

  saveLastSentDate(getTodayDateString());
  console.log("Sent Sunday chore reminder and points snapshot");
}

export function startSundayChoreReminder() {
  if (!process.env.DISCORD_REMINDER_CHANNEL_ID?.trim()) {
    console.warn(
      "DISCORD_REMINDER_CHANNEL_ID is not set — Sunday chore ping is off",
    );
    return;
  }

  const tick = async () => {
    if (!shouldSendReminder()) return;
    try {
      await sendSundayUpdate();
    } catch (error) {
      console.error("Failed to send Sunday chore reminder", error);
    }
  };

  void tick();
  setInterval(() => {
    void tick();
  }, 60_000);

  console.log(
    `Sunday chore reminder armed for ${reminderHour()}:00 Perth`,
  );
}
