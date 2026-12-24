import type { NextConfig } from "next";
import { LANDING_URL } from "./configs/site";

const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { globalNotFound: true },
  output: "standalone",
  // With API_PROXY_TARGET set, /api/* is forwarded to that server, so the browser talks to the web
  // address only and the session cookie stays there.
  // The public landing page is a separate site; its old routes here point to it or to the workspace.
  async redirects() {
    return [
      { source: "/", destination: "/nexus", permanent: false },
      { source: "/en", destination: "/en/nexus", permanent: false },
      {
        source: "/anggota",
        destination: `${LANDING_URL}/anggota`,
        permanent: false,
      },
      {
        source: "/en/members",
        destination: `${LANDING_URL}/en/members`,
        permanent: false,
      },
    ];
  },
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
