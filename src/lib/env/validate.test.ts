import { afterEach, describe, expect, it } from "vitest";
import { validateEnv } from "@/lib/env/validate";

const KEYS = [
  "DATABASE_URL",
  "AUTH_SECRET",
  "DISCORD_TOKEN",
  "DISCORD_CLIENT_ID",
  "DISCORD_GUILD_ID",
] as const;

const saved: Record<string, string | undefined> = {};

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

function stash() {
  for (const key of KEYS) saved[key] = process.env[key];
}

describe("validateEnv", () => {
  it("requires DATABASE_URL and AUTH_SECRET for web", () => {
    stash();
    delete process.env.DATABASE_URL;
    delete process.env.AUTH_SECRET;
    const result = validateEnv("web");
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("DATABASE_URL"))).toBe(true);
    expect(result.errors.some((e) => e.includes("AUTH_SECRET"))).toBe(true);
  });

  it("accepts filesystem DATABASE_URL", () => {
    stash();
    process.env.DATABASE_URL = "/app/data/happy-house.db";
    process.env.AUTH_SECRET = "a-sufficiently-long-secret";
    const result = validateEnv("web");
    expect(result.ok).toBe(true);
  });

  it("rejects postgres DATABASE_URL", () => {
    stash();
    process.env.DATABASE_URL = "postgres://x";
    process.env.AUTH_SECRET = "a-sufficiently-long-secret";
    expect(validateEnv("web").ok).toBe(false);
  });
});
