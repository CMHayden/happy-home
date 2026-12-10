export type ServiceRole = "web" | "worker" | "bot" | "script";

export type EnvValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

function required(name: string, errors: string[]) {
  const value = process.env[name]?.trim();
  if (!value) {
    errors.push(`${name} is required`);
    return null;
  }
  return value;
}

function optionalWarning(name: string, warnings: string[], message: string) {
  if (!process.env[name]?.trim()) warnings.push(message);
}

/**
 * Validate process env for a given service. Does not print secrets.
 * Call after loadEnv(). Fails closed on missing critical vars.
 */
export function validateEnv(role: ServiceRole): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const databaseUrl = required("DATABASE_URL", errors);
  if (databaseUrl && databaseUrl.includes("://") && !databaseUrl.startsWith("file:")) {
    errors.push(
      "DATABASE_URL must be a filesystem path to a SQLite file (e.g. /app/data/happy-house.db), not a remote database URL.",
    );
  }

  if (role === "web" || role === "script") {
    const secret = required("AUTH_SECRET", errors);
    if (secret && secret.length < 16) {
      errors.push("AUTH_SECRET must be at least 16 characters");
    }
    if (secret && /change-me|dev-happy-house/i.test(secret) && process.env.NODE_ENV === "production") {
      warnings.push("AUTH_SECRET looks like a development placeholder");
    }
  }

  if (role === "web" || role === "worker" || role === "bot") {
    optionalWarning(
      "AIRCON_OPERATOR_ID",
      warnings,
      "AIRCON_OPERATOR_ID is unset — climate controls will use an ephemeral id until configured",
    );
  }

  if (role === "bot") {
    required("DISCORD_TOKEN", errors);
    required("DISCORD_CLIENT_ID", errors);
    required("DISCORD_GUILD_ID", errors);
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function assertEnv(role: ServiceRole) {
  const result = validateEnv(role);
  for (const warning of result.warnings) {
    console.warn(`[env:${role}] ${warning}`);
  }
  if (!result.ok) {
    const detail = result.errors.map((e) => `  - ${e}`).join("\n");
    throw new Error(`Invalid environment for ${role}:\n${detail}`);
  }
  return result;
}

/** Comma-separated hostnames / IPs for Server Actions CSRF + (dev) HMR. */
export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}
