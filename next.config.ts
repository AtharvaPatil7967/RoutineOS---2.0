import type { NextConfig } from "next";
import routes from "./src/components/layout/routes.json";
const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  async redirects() {
    return Object.entries(routes).flatMap(([destination, aliases]) =>
      aliases.map((source) => ({ source, destination, permanent: false })),
    );
  },
};
export default nextConfig;
