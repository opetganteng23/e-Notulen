import { promises as fs } from "fs";
import path from "path";
import { PDFDocument } from "pdf-lib";
import type { Snapshot } from "@/lib/snapshot";
import { htmlRisalah, MARKER } from "@/lib/pdf/template";
import { htmlKePdf } from "@/lib/pdf/render";
import { cariKotak } from "@/lib/pdf/markers";
import { rakitPdf } from "@/lib/pdf/assemble";
import { stempelTtd, type Kotak, type Posisi } from "@/lib/sign/stamp";
import { padesSign } from "@/lib/sign/pades";

type Baca = (key: string) => Promise<Buffer>;

async function font(nama: string) {
  const p = path.join(process.cwd(), "node_modules/@fontsource/noto-sans/files", nama);
  return (await fs.readFile(p)).toString("base64");
}
async function logo() {
  for (const n of ["logo.png", "logo.jpg"]) {
    try {
      const b = await fs.readFile(path.join(process.cwd(), "public/kop", n));
      return `data:image/${n.endsWith("png") ? "png" : "jpeg"};base64,${b.toString("base64")}`;
    } catch {
      /* tidak ada */
    }
  }
  return null;
}
const dataUrl = (b: Buffer, mime: string) => `data:${mime};base64,${b.toString("base64")}`;

export function urlVerifikasi(kode: string, s?: string) {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/verify/${kode}${s ? `?s=${s}` : ""}`;
}

/** Render PDF draft (tanpa TTD) dari snapshot. Mengembalikan bytes, jumlah halaman, posisi kotak TTD. */
export async function buatPdfDraft(s: Snapshot, baca: Baca) {
  const ttdPeserta: Record<string, string> = {};
  for (const h of s.hadir) if (h.ttdKey) ttdPeserta[h.ttdKey] = dataUrl(await baca(h.ttdKey), "image/png");
  const foto: Record<string, string> = {};
  for (const f of s.foto) foto[f.key] = dataUrl(await baca(f.key), "image/jpeg");
  const html = htmlRisalah(s, {
    fontRegular: await font("noto-sans-latin-400-normal.woff2"),
    fontBold: await font("noto-sans-latin-700-normal.woff2"),
    logo: await logo(),
    ttdPeserta,
    foto,
  });
  const utama = await htmlKePdf(html);
  const kotak = await cariKotak(utama, [MARKER.penyetuju, MARKER.notulis]);
  const materi: Uint8Array[] = [];
  for (const m of s.materiPdf) materi.push(await baca(m.key));
  const { bytes, halaman } = await rakitPdf(utama, materi, { nomor: s.nomorDokumen, versi: s.versi, verUrl: urlVerifikasi(s.kodeVerifikasi) });
  return { bytes: Buffer.from(bytes), halaman, kotak: { penyetuju: kotak[MARKER.penyetuju], notulis: kotak[MARKER.notulis] } as Record<"penyetuju" | "notulis", Kotak> };
}

type DataStempel = { posisi: Posisi; tanggal: string; verUrl: string; nama: string; jabatan: string };

/** Stempel TTD satu penanda tangan di posisi yang sudah dikunci (seperti E-Sign: kunci dulu, baru stempel). */
export async function stempelPdf(pdf: Uint8Array, ttd: DataStempel[]) {
  const doc = await PDFDocument.load(pdf);
  for (const t of ttd) await stempelTtd(doc, t.posisi, { nama: t.nama, jabatan: t.jabatan, tanggal: t.tanggal, verUrl: t.verUrl });
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}

/** Stempel semua lalu PAdES satu kali (dipakai skrip uji). */
export async function buatPdfFinal(draft: Uint8Array, ttd: DataStempel[]) {
  return padesSign(await stempelPdf(draft, ttd));
}
