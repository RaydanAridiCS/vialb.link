import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-hosting first: produces .next/standalone with a minimal server.js.
  output: "standalone",
  // Cache Components is intentionally OFF. Every page is rendered per request
  // so the proxy can inject a fresh CSP nonce (see src/proxy.ts and
  // docs/architecture.md#rendering-model).
  cacheComponents: false,
  poweredByHeader: false,
  serverExternalPackages: [
    "@node-rs/argon2",
    "@maxmind/geoip2-node",
    "ioredis",
    "pino",
    "pino-pretty",
    "sharp",
  ],
  // A folder named `@x` is a parallel-route slot in the App Router, so bio pages
  // (`/@handle`) are served by `/u/[handle]` through a rewrite. The proxy (CSP
  // nonce) runs first and sees the original path.
  async rewrites() {
    return { beforeFiles: [{ source: "/@:handle", destination: "/u/:handle" }] };
  },
  // Without this, browsers ask again for every example photo on each visit.
  async headers() {
    return [
      { source: "/examples/:file", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
