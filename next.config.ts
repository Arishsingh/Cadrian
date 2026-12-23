import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server function logs include their arguments, which would print passwords.
  logging: { serverFunctions: false },
  devIndicators: false,
  // Lets an open page notice that a newer version is online.
  env: { APP_VERSION: process.env.VERCEL_DEPLOYMENT_ID ?? "local" },
  cacheComponents: true,
  partialPrefetching: true,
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
