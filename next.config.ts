import type { NextConfig } from "next";

/** LAN hosts used to open the app (phone / other PC), not just localhost. */
const lanHosts = [
  "192.168.1.107",
  "192.168.1.108",
  "192.168.1.110",
  "192.168.1.111",
  "192.168.1.112",
  "192.168.1.114",
];

const nextConfig: NextConfig = {
  // Dev server: allow loading / HMR when the browser origin is a LAN IP
  allowedDevOrigins: lanHosts,
  // Server Actions CSRF: allow Origin host:port when it differs from Host
  experimental: {
    serverActions: {
      allowedOrigins: lanHosts.flatMap((host) => [host, `${host}:3000`]),
    },
  },
  output: "standalone",
};

export default nextConfig;
