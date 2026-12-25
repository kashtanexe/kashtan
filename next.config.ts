import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Requirements documents are uploaded through a server action. Vercel caps request bodies at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  serverExternalPackages: ["mammoth", "unpdf"],
  // Demo store writes a JSON file; keep it out of the server bundle trace.
  outputFileTracingExcludes: { "*": [".data/**"] },
};

export default nextConfig;
