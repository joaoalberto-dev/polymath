import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const DEV_API_ORIGIN = "http://localhost:8787";

const nextConfig = (phase: string): NextConfig => ({
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // A static export has no server: in production Cloudflare routes /api to the Worker, and in
  // development `npm run dev:api` serves that same Worker. Rewrites only work without the export.
  ...(phase === PHASE_DEVELOPMENT_SERVER
    ? {
        rewrites: async () => [
          { source: "/api/:path*", destination: `${DEV_API_ORIGIN}/api/:path*` },
        ],
      }
    : { output: "export" }),
});

export default nextConfig;
