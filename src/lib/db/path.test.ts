import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveDatabasePath } from "@/lib/db/path";

describe("resolveDatabasePath", () => {
  it("resolves relative paths against cwd", () => {
    const resolved = resolveDatabasePath("./data/x.db", "/opt/happy-house");
    expect(resolved).toBe(path.resolve("/opt/happy-house", "./data/x.db"));
  });

  it("keeps absolute paths", () => {
    expect(resolveDatabasePath("/app/data/happy-house.db")).toBe(
      "/app/data/happy-house.db",
    );
  });

  it("rejects remote database URLs", () => {
    expect(() => resolveDatabasePath("postgres://localhost/db")).toThrow(
      /filesystem path/i,
    );
  });
});
