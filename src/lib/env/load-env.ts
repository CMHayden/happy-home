/**
 * Load .env files before any DATABASE_URL / AUTH_SECRET consumers run.
 * Safe to call multiple times. Next.js already loads env for the web app;
 * worker, bot, and scripts must call this before importing db modules.
 */
import { config as loadDotenv } from "dotenv";
import fs from "node:fs";
import path from "node:path";

let loaded = false;

function tryLoad(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  loadDotenv({ path: filePath, override: false });
}

export function loadEnv(options?: { cwd?: string }) {
  if (loaded) return;
  const cwd = options?.cwd ?? process.cwd();
  // Prefer .env.local for local/dev overrides; .env for shared defaults.
  tryLoad(path.resolve(cwd, ".env.local"));
  tryLoad(path.resolve(cwd, ".env"));
  loaded = true;
}

export function resetLoadEnvForTests() {
  loaded = false;
}
