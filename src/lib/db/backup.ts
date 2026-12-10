import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { getSqlite, getDatabasePath } from "@/lib/db/client";

export type BackupResult = {
  path: string;
  bytes: number;
};

function backupRoot(): string {
  const configured = process.env.BACKUP_DIR?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  const dbPath = getDatabasePath();
  return path.resolve(path.dirname(dbPath), "..", "backups");
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

/**
 * Consistent SQLite snapshot via the backup API (safe with WAL writers).
 */
export async function backupDatabase(options?: {
  label?: string;
  directory?: string;
}): Promise<BackupResult> {
  const dir = options?.directory ?? backupRoot();
  fs.mkdirSync(dir, { recursive: true });
  const label = options?.label ? `${options.label}-` : "";
  const target = path.join(dir, `happy-house-${label}${stamp()}.db`);

  const sqlite = getSqlite();
  await sqlite.backup(target);

  const verify = new Database(target, { readonly: true });
  try {
    const row = verify.pragma("integrity_check") as {
      integrity_check: string;
    }[];
    const ok = row?.[0]?.integrity_check === "ok";
    if (!ok) {
      throw new Error(`Backup integrity_check failed for ${target}`);
    }
  } finally {
    verify.close();
  }

  const bytes = fs.statSync(target).size;
  return { path: target, bytes };
}

export type RetentionPolicy = {
  keepDaily: number;
  keepWeekly: number;
};

export function defaultRetention(): RetentionPolicy {
  return {
    keepDaily: Number(process.env.BACKUP_KEEP_DAILY ?? 14),
    keepWeekly: Number(process.env.BACKUP_KEEP_WEEKLY ?? 4),
  };
}

/**
 * Prune timestamped backups under BACKUP_DIR using simple daily/weekly retention.
 */
export function pruneBackups(
  directory?: string,
  policy: RetentionPolicy = defaultRetention(),
): { deleted: string[]; kept: string[] } {
  const dir = directory ?? backupRoot();
  if (!fs.existsSync(dir)) return { deleted: [], kept: [] };

  const files = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith("happy-house-") && name.endsWith(".db"))
    .map((name) => {
      const full = path.join(dir, name);
      return { name, full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);

  const keep = new Set<string>();
  const daily = Math.max(0, policy.keepDaily);
  const weekly = Math.max(0, policy.keepWeekly);

  for (const file of files.slice(0, daily)) {
    keep.add(file.full);
  }

  const weekBuckets = new Map<string, string>();
  for (const file of files) {
    const d = new Date(file.mtime);
    const onejan = new Date(d.getFullYear(), 0, 1);
    const weekNum = Math.ceil(
      ((d.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7,
    );
    const key = `${d.getFullYear()}-W${weekNum}`;
    if (!weekBuckets.has(key)) weekBuckets.set(key, file.full);
  }
  for (const full of [...weekBuckets.values()].slice(0, weekly)) {
    keep.add(full);
  }

  const deleted: string[] = [];
  const kept: string[] = [];
  for (const file of files) {
    if (keep.has(file.full)) {
      kept.push(file.full);
      continue;
    }
    fs.unlinkSync(file.full);
    deleted.push(file.full);
  }
  return { deleted, kept };
}
