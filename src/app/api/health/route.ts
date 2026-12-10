import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const version =
    process.env.npm_package_version ??
    process.env.HAPPY_HOUSE_VERSION ??
    "0.1.0";
  let database: "ok" | "error" = "error";
  let databasePath: string | null = null;

  try {
    const { getSqlite, getDatabasePath } = await import("@/lib/db/client");
    databasePath = getDatabasePath();
    const row = getSqlite().prepare("SELECT 1 AS ok").get() as { ok: number };
    database = row?.ok === 1 ? "ok" : "error";
  } catch {
    database = "error";
  }

  let workerOnline = false;
  let botOnline: boolean | null = null;
  try {
    const { getWorkerHealth } = await import("@/lib/aircon/worker-health");
    workerOnline = getWorkerHealth().online;
  } catch {
    workerOnline = false;
  }
  try {
    const { getBotHealth } = await import("@/lib/aircon/bot-health");
    botOnline = getBotHealth().online;
  } catch {
    botOnline = null;
  }

  const ok = database === "ok";
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      version,
      service: "web",
      database,
      // Path basename only — no secrets.
      databaseFile: databasePath ? databasePath.split(/[/\\]/).at(-1) : null,
      workerOnline,
      botOnline,
      time: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
