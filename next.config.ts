import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server function logs include their arguments, which would print passwords.
  logging: { serverFunctions: false },
  devIndicators: false,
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
