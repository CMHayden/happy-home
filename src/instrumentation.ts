export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { loadEnv } = await import("@/lib/env/load-env");
  loadEnv();
  const { assertEnv } = await import("@/lib/env/validate");
  assertEnv("web");
}
