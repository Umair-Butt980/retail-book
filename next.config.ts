import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Everything in this app is behind a login and reads live shop data, so the
  // cache-components model buys nothing and only forces `instant = false`
  // annotations on every page.
  cacheComponents: false,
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
