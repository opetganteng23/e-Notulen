/**
 * FR-F2: cocokkan PDF bertanda tangan yang diunggah dengan versi final.
 * 1) Baca QR verifikasi di footer (juga dari PDF hasil scan) lalu cocokkan kode verifikasinya.
 * 2) Bila QR tak terbaca, baca teks footer ("<nomor> · v<versi> · Halaman x dari y") pada PDF digital.
 * Bila keduanya gagal: "tidak_terbaca" dan admin memeriksa manual.
 */
import { bacaKodeQr } from "@/lib/pdf/baca-qr";

export type HasilCek = { status: "cocok" | "versi_lain" | "dokumen_lain" | "tidak_terbaca"; ditemukan: string | null; pesan: string; sumber?: "qr" | "teks" };

/** Murni: nilai kode verifikasi dari QR terhadap versi yang diharapkan dan versi lain rapat yang sama. */
export function nilaiKodeQr(kode: string, harap: { nomor: string; versi: number; kode: string; kodeLain?: Record<string, number> }): HasilCek {
  if (kode === harap.kode) return { status: "cocok", ditemukan: kode, sumber: "qr", pesan: `QR verifikasi cocok dengan ${harap.nomor} v${harap.versi}.` };
  const v = harap.kodeLain?.[kode];
  if (v !== undefined) return { status: "versi_lain", ditemukan: kode, sumber: "qr", pesan: `QR menunjukkan versi ${v}, sedangkan versi final yang menunggu TTD adalah v${harap.versi}.` };
  return { status: "dokumen_lain", ditemukan: kode, sumber: "qr", pesan: `QR verifikasi bukan milik ${harap.nomor} v${harap.versi} (dokumen lain).` };
}

const POLA = /(RTM-[A-Z0-9-]+\/\d{4}\/\d{3,})\s*[·.•-]?\s*v(\d+)/;

/** Murni (mudah diuji): nilai teks yang sudah diekstrak terhadap nomor & versi yang diharapkan. */
export function nilaiTeks(teks: string, harap: { nomor: string; versi: number }): HasilCek {
  const m = POLA.exec(teks.replace(/\s+/g, " "));
  if (!m) return { status: "tidak_terbaca", ditemukan: null, pesan: "QR dan nomor dokumen tidak terbaca otomatis (scan buram, terpotong, atau format gambar tidak didukung). Periksa nomor dan versi di footer secara manual." };
  const [, nomor, v] = m;
  const ditemukan = `${nomor} v${v}`;
  if (nomor !== harap.nomor) return { status: "dokumen_lain", ditemukan, pesan: `File ini tampaknya dokumen lain (${ditemukan}), bukan ${harap.nomor} v${harap.versi}.` };
  if (Number(v) !== harap.versi) return { status: "versi_lain", ditemukan, pesan: `File ini versi ${v}, sedangkan versi final yang menunggu TTD adalah v${harap.versi}.` };
  return { status: "cocok", ditemukan, pesan: `Nomor dokumen dan versi cocok (${ditemukan}).` };
}

export async function cekPdfUpload(pdf: Uint8Array, harap: { nomor: string; versi: number; kode?: string; kodeLain?: Record<string, number> }): Promise<HasilCek> {
  if (harap.kode) {
    const kode = await bacaKodeQr(pdf);
    if (kode) return nilaiKodeQr(kode, { ...harap, kode: harap.kode });
  }
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false });
    const doc = await task.promise;
    let teks = "";
    for (let i = 1; i <= Math.min(doc.numPages, 3); i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      teks += " " + (tc.items as { str?: string }[]).map((x) => x.str ?? "").join(" ");
      const h = nilaiTeks(teks, harap);
      if (h.status !== "tidak_terbaca") {
        await task.destroy();
        return h;
      }
    }
    await task.destroy();
    return nilaiTeks(teks, harap);
  } catch {
    return { status: "tidak_terbaca", ditemukan: null, pesan: "PDF tidak bisa dibaca otomatis. Periksa nomor dan versi secara manual." };
  }
}
