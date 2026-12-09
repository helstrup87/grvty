import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@prisma/client", "mammoth", "pdf-lib"],
  // grvty.dk og www.grvty.dk peger på samme Render-service; appen bor på app.grvty.dk.
  async redirects() {
    return ["grvty.dk", "www.grvty.dk"].map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination: "https://app.grvty.dk/:path*",
      permanent: true,
    }));
  },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
};

export default withNextIntl(nextConfig);
