// Salin worker pdf.js (versi yang sama dengan pdfjs-dist terpasang) ke public/ untuk pratinjau posisi TTD di browser.
import { copyFileSync, mkdirSync } from "fs";
mkdirSync("public/pdfjs", { recursive: true });
copyFileSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "public/pdfjs/pdf.worker.min.mjs");
