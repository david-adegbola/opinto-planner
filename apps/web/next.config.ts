import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  transpilePackages: ["@uef-planner/domain", "@uef-planner/scheduling-engine"],
};

export default nextConfig;
