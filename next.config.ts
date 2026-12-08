import type { NextConfig } from "next"

/**
 * Export estático (S3 + CloudFront). Sem SSR, middleware ou server actions.
 * `trailingSlash: true` gera `/rota/index.html`; a CloudFront Function do
 * stack edge reescreve `/rota` e `/rota/` para `/rota/index.html`.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
