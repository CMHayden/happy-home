import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/** scrypt$N$r$p$saltB64$urlHashB64 */
const PREFIX = "scrypt";
const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;
const SALT_BYTES = 16;

export function isPasswordHashed(stored: string): boolean {
  return stored.startsWith(`${PREFIX}$`);
}

export function hashPassword(password: string): string {
  if (!password) throw new Error("Password must not be empty");
  const salt = randomBytes(SALT_BYTES);
  const hash = scryptSync(password, salt, KEYLEN, { N, r: R, p: P });
  return [
    PREFIX,
    String(N),
    String(R),
    String(P),
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

function verifyScrypt(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PREFIX) return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4]!, "base64url");
  const expected = Buffer.from(parts[5]!, "base64url");
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;
  const actual = scryptSync(password, salt, expected.length, {
    N: n,
    r,
    p,
  });
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function verifyPlaintext(password: string, stored: string): boolean {
  const a = Buffer.from(password, "utf8");
  const b = Buffer.from(stored, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export type PasswordCheck = {
  ok: boolean;
  /** True when stored value was plaintext and matched — caller should rehash. */
  needsRehash: boolean;
};

/**
 * Verify a password against a stored value.
 * Supports scrypt hashes and legacy plaintext (for one-time transparent upgrade).
 */
export function checkPassword(password: string, stored: string): PasswordCheck {
  if (!stored) return { ok: false, needsRehash: false };
  if (isPasswordHashed(stored)) {
    return { ok: verifyScrypt(password, stored), needsRehash: false };
  }
  const ok = verifyPlaintext(password, stored);
  return { ok, needsRehash: ok };
}
