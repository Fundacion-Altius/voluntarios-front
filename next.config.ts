import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // matching all API routes
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Credentials", value: "true" },
          { key: "Access-Control-Allow-Origin", value: "*" }, // replace this your actual origin
          {
            key: "Access-Control-Allow-Methods",
            value: "GET,DELETE,PATCH,POST,PUT",
          },
          {
            key: "Access-Control-Allow-Headers",
            value:
              "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version",
          },
        ],
      },
    ];
  },
  // assetPrefix: process.env.NODE_ENV === "production" ? "/voluntarios" : "",
  async rewrites() {
    return [
      { source: "/loading", destination: "/loading.html" },
      {
        source: "/api/:path*",
        // destination: "http://localhost:3001/api/:path*",
        destination: `${process.env.API_URL}/api/:path*`,

        // destination: 'http://back:3001/api/:path*',
      },
    ];
  },
};

export default nextConfig;
