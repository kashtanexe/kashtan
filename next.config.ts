import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Requirements documents are uploaded through a server action. Vercel caps request bodies at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  serverExternalPackages: ["mammoth", "unpdf"],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com https://login.microsoftonline.com https://accounts.google.com" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Links to vendors' forms carry their key: other sites only see the domain.
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
  // Demo store writes a JSON file; keep it out of the server bundle trace.
  outputFileTracingExcludes: { "*": [".data/**"] },
};

export default nextConfig;
