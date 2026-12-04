import type { NextConfig } from "next";

const apiInternalUrl = process.env.API_INTERNAL_URL || "http://api:4000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@uef-planner/domain", "@uef-planner/scheduling-engine"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiInternalUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
