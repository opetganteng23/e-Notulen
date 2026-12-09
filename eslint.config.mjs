import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Gambar privat (foto rapat, TTD) dilayani lewat API ber-otorisasi, bukan next/image.
    rules: { "@next/next/no-img-element": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".data/**",
    // Worker pdf.js hasil salinan scripts/salin-pdf-worker.mjs (kode pihak ketiga yang sudah diminifikasi)
    "public/pdfjs/**",
  ]),
]);

export default eslintConfig;
