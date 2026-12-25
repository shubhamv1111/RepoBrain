import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined, // set in the Dockerfile
  experimental: { optimizePackageImports: ["lucide-react"] },
};

export default nextConfig;
