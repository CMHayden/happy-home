import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const [username, password] = process.argv.slice(2);

if (!username || !password) {
  console.error("Usage: npm run db:create-user -- <username> <password>");
  process.exit(1);
}

const dbPath = process.env.DATABASE_URL ?? "./data/happy-house.db";
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

try {
  const result = db
    .prepare("INSERT INTO users (username, password) VALUES (?, ?)")
    .run(username, password);
  console.log(`Created user "${username}" (id: ${result.lastInsertRowid})`);
} catch (error) {
  if (error && typeof error === "object" && "code" in error && error.code === "SQLITE_CONSTRAINT_UNIQUE") {
    console.error(`User "${username}" already exists`);
    process.exit(1);
  }
  throw error;
} finally {
  db.close();
}
