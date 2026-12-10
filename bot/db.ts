/** Shared SQLite client — env must be loaded before this module is imported. */
export {
  db,
  closeDatabase,
  getDatabasePath,
  getSqlite,
} from "../src/lib/db/client";
