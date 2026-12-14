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
    // Biner Chromium (*.br) dibaca @sparticuz/chromium lewat path runtime, jadi tidak terlacak otomatis.
    // Tanpa ini, "Setujui" di Vercel gagal cepat: "The input directory .../@sparticuz/chromium/bin does not exist" (BUG-P1-002).
    "/api/rapat/*/transisi": ["./node_modules/@sparticuz/chromium/bin/**"],
    // pdf.js di Node memuat worker lewat import dinamis yang juga tidak terlacak (cari kotak TTD, cek PDF upload).
    "/api/rapat/**": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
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
