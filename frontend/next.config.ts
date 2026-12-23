import type { NextConfig } from "next";

const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${backendUrl}/api/auth/:path*`,
      },
      {
        source: "/api/user/:path*",
        destination: `${backendUrl}/api/user/:path*`,
      },
      {
        source: "/api/projects/:path*",
        destination: `${backendUrl}/api/projects/:path*`,
      },
      {
        source: "/api/notifications/:path*",
        destination: `${backendUrl}/api/notifications/:path*`,
      },
      {
        source: "/api/repos/:path*",
        destination: `${backendUrl}/api/repos/:path*`,
      },
    ];
  },
};

export default nextConfig;
