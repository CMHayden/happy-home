import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { config as loadDotenv } from "dotenv";

loadDotenv({ path: ".env.local", override: false });
loadDotenv({ path: ".env", override: false });

const force = process.argv.includes("--force");
const dateArg = process.argv.find((arg) => arg.startsWith("--date="));
const date = dateArg?.slice("--date=".length);

if (!process.env.DATABASE_URL?.trim()) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const dbPathRaw = process.env.DATABASE_URL.trim();
const dbPath = path.isAbsolute(dbPathRaw)
  ? dbPathRaw
  : path.resolve(process.cwd(), dbPathRaw);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");

function getTodayInPerth() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Australia/Perth",
  }).format(new Date());
}

function isSundayInPerth(forDate) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Australia/Perth",
    weekday: "short",
  }).format(new Date(`${forDate}T12:00:00`));
  return weekday === "Sun";
}

function getWeekRange(forDate) {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Australia/Perth",
    weekday: "short",
  }).format(new Date(`${forDate}T12:00:00`));

  const map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const day = map[weekday] ?? 0;
  const daysFromMonday = day === 0 ? 6 : day - 1;

  const start = new Date(`${forDate}T12:00:00`);
  start.setDate(start.getDate() - daysFromMonday);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    weekStart: start.toISOString().slice(0, 10),
    weekEnd: end.toISOString().slice(0, 10),
  };
}

try {
  const targetDate = date ?? getTodayInPerth();

  if (!force && !isSundayInPerth(targetDate)) {
    console.error(
      "Skipped: weekly points are archived on Sunday night (Perth time).",
    );
    console.error("Use --force to run anyway, or --date=YYYY-MM-DD for a Sunday.");
    process.exit(1);
  }

  const { weekStart, weekEnd } = getWeekRange(targetDate);
  const savedAt = new Date().toISOString();

  const totals = db
    .prepare(
      `
      SELECT u.username AS username, COALESCE(SUM(cc.effort_score), 0) AS points
      FROM users u
      LEFT JOIN chores c ON c.username = u.username
      LEFT JOIN chore_completions cc
        ON cc.chore_id = c.id
       AND cc.completed_date >= ?
       AND cc.completed_date <= ?
      GROUP BY u.username
      ORDER BY u.username
    `,
    )
    .all(weekStart, weekEnd);

  const upsert = db.prepare(
    `
    INSERT INTO weekly_scores (username, week_start, week_end, points, saved_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(username, week_start) DO UPDATE SET
      week_end = excluded.week_end,
      points = excluded.points,
      saved_at = excluded.saved_at
  `,
  );

  const archive = db.transaction((rows) => {
    for (const row of rows) {
      upsert.run(row.username, weekStart, weekEnd, row.points, savedAt);
    }
  });

  archive(totals);

  console.log(`Archived weekly points for ${weekStart} to ${weekEnd}:`);
  for (const row of totals) {
    console.log(`  ${row.username}: ${row.points} pts`);
  }
} finally {
  db.close();
}
