// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Разрешаем отдавать картинки с бэкенда
    remotePatterns: [
      {
        protocol: "http",
        hostname: "185.47.167.143",
        port: "3005",
        pathname: "/uploads/**",
      },
    ],
  },
};

export default nextConfig;
