import type { NextConfig } from "next";

const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  output: "standalone",
  // With API_PROXY_TARGET set, /api/* is forwarded to that server, so the browser talks to the web
  // address only and the session cookie stays there.
  async rewrites() {
    return apiProxyTarget
      ? [
          {
            source: "/api/:path*",
            destination: `${apiProxyTarget}/api/:path*`,
          },
        ]
      : [];
  },
};

export default nextConfig;
