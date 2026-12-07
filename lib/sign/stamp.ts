// Port dari stampSignature() di AILO E-Sign server.js. Bedanya: posisi kotak
// berasal dari penanda teks di PDF (koordinat poin PDF), bukan piksel hasil drag.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { winAnsi } from "@/lib/pdf/teks";

export type Kotak = { page: number; x: number; y: number; w: number; h: number }; // y = bawah kotak (poin PDF)

export async function stempelTtd(
  pdfDoc: PDFDocument,
  kotak: Kotak,
  p: { nama: string; jabatan: string; tanggal: string; verUrl: string },
) {
  const page = pdfDoc.getPage(kotak.page);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const qr = await QRCode.toBuffer(p.verUrl, { width: 300, margin: 1, errorCorrectionLevel: "M" });
  const img = await pdfDoc.embedPng(qr);
  const qrSize = Math.min(kotak.h - 4, 62);
  const qrX = kotak.x + (kotak.w - qrSize) / 2;
  const qrY = kotak.y + kotak.h - qrSize - 2;
  page.drawImage(img, { x: qrX, y: qrY, width: qrSize, height: qrSize });
  const center = (t: string, y: number, size: number, f = font, color = rgb(0.25, 0.25, 0.25)) => {
    const s = winAnsi(t);
    const w = f.widthOfTextAtSize(s, size);
    page.drawText(s, { x: kotak.x + (kotak.w - w) / 2, y, size, font: f, color });
  };
  center(`Ditandatangani elektronik ${p.tanggal}`, qrY - 8, 6);
}
