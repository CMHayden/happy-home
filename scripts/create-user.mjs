import { config as loadDotenv } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import Database from "better-sqlite3";

loadDotenv({ path: ".env.local", override: false });
loadDotenv({ path: ".env", override: false });

const [username, password] = process.argv.slice(2);

if (!username || !password) {
  console.error("Usage: npm run db:create-user -- <username> <password>");
  process.exit(1);
}

if (!process.env.DATABASE_URL?.trim()) {
  console.error("DATABASE_URL is required (set in .env.local)");
  process.exit(1);
}

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

function hashPassword(plain) {
  const salt = randomBytes(16);
  const hash = scryptSync(plain, salt, KEYLEN, { N, r: R, p: P });
  return [
    "scrypt",
    String(N),
    String(R),
    String(P),
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

const dbPathRaw = process.env.DATABASE_URL.trim();
const dbPath = path.isAbsolute(dbPathRaw)
  ? dbPathRaw
  : path.resolve(process.cwd(), dbPathRaw);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");

try {
  const result = db
    .prepare("INSERT INTO users (username, password) VALUES (?, ?)")
    .run(username, hashPassword(password));
  console.log(`Created user "${username}" (id: ${result.lastInsertRowid})`);
} catch (error) {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "SQLITE_CONSTRAINT_UNIQUE"
  ) {
    console.error(`User "${username}" already exists`);
    process.exit(1);
  }
  throw error;
} finally {
  db.close();
}
