import type { NextConfig } from "next";
import path from "node:path";
import { existsSync } from "node:fs";

const rootEnvironment = path.resolve(__dirname, "../../.env");
if (existsSync(rootEnvironment)) process.loadEnvFile(rootEnvironment);

const config: NextConfig = {
  htmlLimitedBots: /.*/,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  output: "standalone",
  outputFileTracingRoot: path.resolve(__dirname, "../.."),
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "vavkmgwwhhykktqrmwdm.supabase.co", pathname: "/storage/v1/object/public/images/**", search: "" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/photo-**" },
      { protocol: "https", hostname: "web-collegechalo.s3.ap-south-1.amazonaws.com", pathname: "/admin-panel/images/**", search: "" },
      { protocol: "https", hostname: "web-collegechalo.s3.ap-south-1.amazonaws.com", pathname: "/admin-panel/colleges/**", search: "" },
      { protocol: "https", hostname: "web-collegechalo.s3.ap-south-1.amazonaws.com", pathname: "/colleges/*/banner.*", search: "" },
    ],
  },
  async rewrites() {
    // Public sitemap files live at the root so their URL scope covers the whole site.
    return { beforeFiles: [{
      source: "/sitemap-:file([a-z]+-[1-9][0-9]*).xml",
      destination: "/sitemaps/:file.xml",
    }] };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/admin", destination: "/dashboard", permanent: true },
      { source: "/admin/login", destination: "/login", permanent: true },
      ...["leads", "unified-leads", "pg-enquiries"].map((section) => ({
        source: `/admin/${section}`,
        destination: "/dashboard/crm",
        permanent: true,
      })),
      ...[
        "seo",
        "blogs",
        "colleges",
        "reviews",
        "pg-listings",
        "success-stories",
      ].map((section) => ({
        source: `/admin/${section}`,
        destination: "/dashboard/seo",
        permanent: true,
      })),
      // Public aliases resolve through the content API to their final canonical URL.
      // Keeping them here would create a second, potentially conflicting route registry.
      {
        source: "/admin/:path*",
        destination: "/dashboard/admin",
        permanent: true,
      },
    ];
  },
};

export default config;
