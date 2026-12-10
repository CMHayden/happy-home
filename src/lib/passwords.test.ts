import { describe, expect, it } from "vitest";
import {
  checkPassword,
  hashPassword,
  isPasswordHashed,
} from "@/lib/passwords";

describe("passwords", () => {
  it("hashes with unique salts", () => {
    const a = hashPassword("secret-pass");
    const b = hashPassword("secret-pass");
    expect(isPasswordHashed(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(checkPassword("secret-pass", a).ok).toBe(true);
    expect(checkPassword("wrong", a).ok).toBe(false);
  });

  it("upgrades legacy plaintext transparently", () => {
    const check = checkPassword("legacy", "legacy");
    expect(check.ok).toBe(true);
    expect(check.needsRehash).toBe(true);
  });

  it("rejects mismatched plaintext", () => {
    expect(checkPassword("a", "b").ok).toBe(false);
  });
});
