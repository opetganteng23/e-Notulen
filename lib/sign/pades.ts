// Port dari AILO E-Sign lib/pdfCryptoSign.js: tanda tangan kriptografis PAdES/CMS
// (detached PKCS#7) di atas stempel visual, sehingga perubahan byte PDF terdeteksi.
// Perbedaan: .p12 dibaca dari env base64 (Vercel tidak punya disk permanen).
import { PDFDocument } from "pdf-lib";
import { pdflibAddPlaceholder } from "@signpdf/placeholder-pdf-lib";
import signpdfMod from "@signpdf/signpdf";
import { P12Signer } from "@signpdf/signer-p12";
import { buatP12SelfSigned } from "@/lib/sign/cert";

const g = globalThis as unknown as { __devP12?: Buffer };

function ambilP12(): { p12: Buffer; passphrase: string } {
  const b64 = process.env.SIGNING_P12_BASE64;
  const passphrase = process.env.SIGNING_P12_PASSPHRASE ?? "";
  if (b64) return { p12: Buffer.from(b64, "base64"), passphrase };
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_EPHEMERAL_CERT !== "1") {
    throw new Error("SIGNING_P12_BASE64 belum diatur. Jalankan `npm run cert` lalu isi env.");
  }
  console.warn("[pades] SIGNING_P12_BASE64 kosong: memakai sertifikat sementara (hanya untuk pengembangan).");
  g.__devP12 ??= buatP12SelfSigned("dev");
  return { p12: g.__devP12, passphrase: "dev" };
}

export async function padesSign(pdfBytes: Uint8Array, opt: { reason?: string; location?: string; name?: string } = {}) {
  const { p12, passphrase } = ambilP12();
  const pdfDoc = await PDFDocument.load(pdfBytes);
  pdflibAddPlaceholder({
    pdfDoc,
    reason: opt.reason ?? "Pengesahan risalah RTM",
    contactInfo: process.env.SIGNING_CONTACT ?? "",
    name: opt.name ?? "Direktorat CoE AILO - e-Notulen AILO",
    location: opt.location ?? "Bandung",
  });
  // Object stream merusak byte-range placeholder yang dipakai signpdf.
  const withPlaceholder = Buffer.from(await pdfDoc.save({ useObjectStreams: false }));
  const signer = new P12Signer(p12, { passphrase });
  const signpdf = (signpdfMod as unknown as { default?: typeof signpdfMod }).default ?? signpdfMod;
  return Buffer.from(await (signpdf as unknown as { sign: (b: Buffer, s: P12Signer) => Promise<Buffer> }).sign(withPlaceholder, signer));
}
