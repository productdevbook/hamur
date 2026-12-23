import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: true,
  basePath: "/docs",
  images: { remotePatterns: [{ hostname: "images.example.com" }] },
  async redirects() {
    return [{ source: "/old", destination: "/posts/1", permanent: true }];
  },
};

export default nextConfig;
