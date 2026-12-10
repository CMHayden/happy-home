import path from "node:path";

/**
 * Resolve DATABASE_URL to an absolute filesystem path.
 * Rejects remote DB URLs so we never silently open the wrong store.
 */
export function resolveDatabasePath(
  raw: string | undefined = process.env.DATABASE_URL,
  cwd: string = process.cwd(),
): string {
  const value = (raw ?? "./data/happy-house.db").trim();
  if (!value) {
    throw new Error("DATABASE_URL is empty");
  }
  if (/^(postgres|mysql|http|https|mongodb):/i.test(value)) {
    throw new Error(
      `DATABASE_URL must be a SQLite filesystem path, got remote URL scheme`,
    );
  }
  const withoutFile = value.startsWith("file:")
    ? value.slice("file:".length)
    : value;
  return path.isAbsolute(withoutFile)
    ? withoutFile
    : path.resolve(cwd, withoutFile);
}
