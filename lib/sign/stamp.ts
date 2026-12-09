// Port dari stampSignature() di AILO E-Sign server.js (mode "full"): tanggal di atas, QR verifikasi,
// garis, nama, jabatan, semuanya di dalam kotak persegi yang diseret lalu dikunci penanda tangan.
// Posisi disimpan seperti di E-Sign: piksel terhadap bingkai pratinjau selebar 794 px (A4 @96 dpi).
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { winAnsi } from "@/lib/pdf/teks";

export type Kotak = { page: number; x: number; y: number; w: number; h: number }; // y = bawah kotak (poin PDF), page 0-based

export const FRAME_WIDTH = 794;
export const UKURAN_MIN = 80;
export const UKURAN_MAX = 300;
/** Posisi kotak TTD ala E-Sign: page 1-based, posX/posY/size dalam piksel bingkai 794 px. */
export type Posisi = { page: number; posX: number; posY: number; size: number };

export const clampUkuran = (n: number) => Math.max(UKURAN_MIN, Math.min(UKURAN_MAX, Number.isFinite(n) ? n : 200));

/** Posisi awal dari kotak penanda di template: kotak persegi di tengah area tanda tangan. */
export function posisiDariKotak(k: Kotak, pageWidth = 595.28, pageHeight = 841.89): Posisi {
  const s = FRAME_WIDTH / pageWidth;
  const size = clampUkuran(Math.min(k.w, k.h) * s);
  const leftPx = k.x * s + (k.w * s - size) / 2;
  const topPx = (pageHeight - (k.y + k.h)) * s;
  return { page: k.page + 1, posX: Math.round(leftPx), posY: Math.round(topPx), size: Math.round(size) };
}

/** Piksel bingkai -> kotak poin PDF pada halaman berukuran (w,h). */
export function posisiKeKotak(p: Posisi, pageWidth: number, pageHeight: number): Kotak {
  const scale = pageWidth / FRAME_WIDTH;
  const w = p.size * scale;
  return { page: p.page - 1, x: p.posX * scale, y: pageHeight - p.posY * scale - w, w, h: w };
}

export async function stempelTtd(
  pdfDoc: PDFDocument,
  pos: Posisi,
  p: { nama: string; jabatan: string; tanggal: string; verUrl: string },
) {
  const pages = pdfDoc.getPages();
  const page = pages[Math.max(0, Math.min(pos.page - 1, pages.length - 1))];
  const { width: pageWidth, height: pageHeight } = page.getSize();
  const k = posisiKeKotak({ ...pos, size: clampUkuran(pos.size) }, pageWidth, pageHeight);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const boxW = k.w;
  const boxH = k.h;
  const showRole = !!p.jabatan;
  const dateRowH = Math.max(6, boxH * 0.12);
  const nameRowH = Math.max(8, boxH * 0.16);
  const roleRowH = showRole ? Math.max(7, boxH * 0.13) : 0;
  const qrAreaH = Math.max(0, boxH - dateRowH - nameRowH - roleRowH);
  const qrSize = Math.max(16, Math.min(boxW, qrAreaH));
  const center = (t: string, y: number, size: number, f = font, color = rgb(0.2, 0.2, 0.2)) => {
    const s = winAnsi(t);
    const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, { x: k.x + (boxW - w) / 2, y, size, font: f, color });
  };
  let top = k.y + boxH;
  top -= dateRowH;
  center(p.tanggal.slice(0, 45), top + dateRowH * 0.25, Math.max(4, boxW * 0.028));
  const qr = await pdfDoc.embedPng(await QRCode.toBuffer(p.verUrl, { width: 400, margin: 1, errorCorrectionLevel: "M" }));
  page.drawImage(qr, { x: k.x + (boxW - qrSize) / 2, y: top - qrAreaH + (qrAreaH - qrSize) / 2, width: qrSize, height: qrSize });
  top -= qrAreaH;
  page.drawLine({ start: { x: k.x + boxW * 0.05, y: top }, end: { x: k.x + boxW * 0.95, y: top }, thickness: 0.75, color: rgb(0, 0, 0) });
  top -= nameRowH;
  center(p.nama.slice(0, 30), top + nameRowH * 0.25, Math.max(5, boxW * 0.05), fontBold, rgb(0, 0, 0));
  if (roleRowH) {
    top -= roleRowH;
    center(p.jabatan.slice(0, 32), top + roleRowH * 0.25, Math.max(4, boxW * 0.044), font, rgb(0.3, 0.3, 0.3));
  }
}
