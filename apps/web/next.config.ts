import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@voiceaura/shared"],
  allowedDevOrigins: ["192.168.1.8", "localhost", "127.0.0.1"],
};

export default nextConfig;
