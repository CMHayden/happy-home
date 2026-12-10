import type { NextConfig } from "next";

/**
 * Hosts allowed for Server Actions CSRF (and allowedDevOrigins in development).
 * Add more via ALLOWED_ORIGINS=192.168.1.50,happy-home.local
 * Hosts may include an optional :port; bare hosts also allow :3000.
 */
function parseAllowedHosts(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  const fromEnv = raw
    ? raw
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

  // Dev defaults: localhost + household LAN IPs used to open the app from phones/PCs.
  // Production should set ALLOWED_ORIGINS explicitly (no silent broad LAN allowlist).
  const defaults =
    process.env.NODE_ENV === "production"
      ? []
      : [
          "localhost",
          "127.0.0.1",
          "192.168.1.107",
          "192.168.1.108",
          "192.168.1.110",
          "192.168.1.111",
          "192.168.1.112",
          "192.168.1.114",
        ];

  return [...new Set([...defaults, ...fromEnv])];
}

const lanHosts = parseAllowedHosts();

function expandOrigins(hosts: string[]): string[] {
  const out: string[] = [];
  for (const host of hosts) {
    out.push(host);
    if (!host.includes(":")) {
      out.push(`${host}:3000`);
    }
  }
  return [...new Set(out)];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: lanHosts,
  experimental: {
    serverActions: {
      allowedOrigins: expandOrigins(lanHosts),
    },
  },
  output: "standalone",
};

export default nextConfig;
