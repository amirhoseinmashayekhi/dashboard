import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AGENTS.md is written by hand in this repository, so Next.js must not edit it.
  agentRules: false,
  experimental: { agentUpgrade: false },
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
