import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    const origin = process.env.FIXMATE_API_URL ?? "http://localhost:8080";
    return [{ source: "/api/v1/demo/:path*", destination: origin + "/api/v1/demo/:path*" }];
  }
};

export default nextConfig;
