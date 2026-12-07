import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { winAnsi } from "@/lib/pdf/teks";

/** Gabung PDF materi (diperkecil 92%) lalu pasang footer + QR verifikasi di setiap halaman. */
export async function rakitPdf(utama: Uint8Array, materi: Uint8Array[], footer: { nomor: string; versi: number; verUrl: string }) {
  const doc = await PDFDocument.load(utama);
  for (const m of materi) {
    try {
      const src = await PDFDocument.load(m, { ignoreEncryption: true });
      const embedded = await doc.embedPages(src.getPages());
      for (const ep of embedded) {
        const page = doc.addPage([595.28, 841.89]);
        const scale = Math.min((595.28 * 0.92) / ep.width, (841.89 * 0.88) / ep.height);
        const w = ep.width * scale;
        const h = ep.height * scale;
        page.drawPage(ep, { x: (595.28 - w) / 2, y: 841.89 - 20 - h, width: w, height: h });
      }
    } catch (e) {
      console.error("Gagal menggabung materi PDF:", e);
    }
  }
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const qr = await doc.embedPng(await QRCode.toBuffer(footer.verUrl, { width: 200, margin: 0, errorCorrectionLevel: "M" }));
  const pages = doc.getPages();
  const total = pages.length;
  const qrSize = 42; // ±15 mm
  pages.forEach((p, i) => {
    const { width } = p.getSize();
    const teks = winAnsi(`${footer.nomor} · v${footer.versi} · Halaman ${i + 1} dari ${total}`);
    p.drawText(teks, { x: 42.5, y: 22, size: 7.5, font, color: rgb(0.3, 0.3, 0.3) });
    p.drawText(winAnsi("Verifikasi keaslian: pindai QR"), { x: 42.5, y: 13, size: 6, font, color: rgb(0.5, 0.5, 0.5) });
    p.drawImage(qr, { x: width - 42.5 - qrSize, y: 8, width: qrSize, height: qrSize });
  });
  doc.setTitle(`Risalah RTM ${footer.nomor} v${footer.versi}`);
  doc.setProducer("e-Notulensi RTM AILO");
  doc.setCreator("e-Notulensi RTM AILO");
  return { bytes: await doc.save(), halaman: total };
}
