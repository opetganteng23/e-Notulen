// Buat .p12 self-signed untuk PAdES lalu cetak nilai env. Jalankan: npm run cert -- "passphrase"
import { writeFileSync, mkdirSync } from "fs";
import { buatP12SelfSigned } from "@/lib/sign/cert";

const pass = process.argv[2] || "ganti-passphrase-ini";
const p12 = buatP12SelfSigned(pass);
mkdirSync("certs", { recursive: true });
writeFileSync("certs/signing-cert.p12", p12);
console.log("certs/signing-cert.p12 dibuat (jangan di-commit).\nTambahkan ke env (Vercel / .env.local):\n");
console.log(`SIGNING_P12_PASSPHRASE=${pass}`);
console.log(`SIGNING_P12_BASE64=${p12.toString("base64")}`);
