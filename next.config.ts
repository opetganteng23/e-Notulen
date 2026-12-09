import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pakai model rendering dinamis klasik: semua halaman membaca sesi/DB per request.
  cacheComponents: false,
  serverExternalPackages: [
    "@sparticuz/chromium",
    "puppeteer-core",
    "pdfjs-dist",
    "pg",
    "@electric-sql/pglite",
    "pdf-lib",
    "@signpdf/signpdf",
    "@signpdf/signer-p12",
    "@signpdf/placeholder-pdf-lib",
    "node-forge",
    "archiver",
    "nodemailer",
    "sharp",
    "jsqr",
  ],
  outputFileTracingIncludes: {
    "/**": ["./node_modules/@fontsource/noto-sans/files/noto-sans-latin-*-normal.woff2", "./public/kop/**"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
