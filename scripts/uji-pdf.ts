// Uji cepat pipeline PDF tanpa database: npx tsx scripts/uji-pdf.ts
import { writeFileSync } from "fs";
import { buatPdfDraft, buatPdfFinal, urlVerifikasi } from "@/lib/pdf/generate";
import { posisiDariKotak } from "@/lib/sign/stamp";
import type { Snapshot } from "@/lib/snapshot";
import { rekapSurvey } from "@/lib/survey";
import QRCode from "qrcode";

async function main() {
  const img = await QRCode.toBuffer("foto contoh", { width: 400 });
  const s: Snapshot = {
    versi: 1, nomorDokumen: "RTM-AILO/2026/011", kodeVerifikasi: "ABCDEF0123456789",
    unit: { kode: "AILO", nama: "Direktorat CoE AILO", induk: "Telkom University", alamat: "Jl. Telekomunikasi No. 1, Terusan Buahbatu, Bandung 40257" },
    namaRtm: "Rapat RTM II 2026", mulai: "2026-12-07T09:00:00Z", selesai: "2026-12-07T09:30:00Z",
    tempat: { jenis: "zoom", ruang: "", linkZoom: "https://zoom.us/j/1" }, agenda: "Evaluasi sasaran mutu semester",
    materi: [1, 3, 5, 7, 11], notulis: { nama: "Indra Aulia", jabatan: "Notulis" }, penyetuju: { nama: "Agus Pratondo", jabatan: "Direktur AILO" },
    ringkasan: "Disepakati follow up narasumber dan publikasi workshop.",
    poin: Array.from({ length: 8 }, (_, i) => ({ no: i + 1, topik: "Persiapan webinar " + (i + 1), pembahasan: "Memastikan narasumber sudah mengirim PPT materi. ".repeat(3), klasifikasiNo: 11, rencanaTindakan: "Follow up narasumber yang belum mengirim PPT", luaran: "PPT materi", pic: "Fadhilah Az-Zahra", target: "2026-12-10T00:00:00Z", status: "On Progress" })),
    hadir: Array.from({ length: 16 }, (_, i) => ({ nama: "Peserta " + (i + 1), idNomor: "1990" + i, jabatan: "Staf", unit: "AILO", checkInAt: "2026-12-07T08:5" + (i % 10) + ":00Z", sumber: i > 13 ? "manual" : "qr", ttdKey: null })),
    survey: rekapSurvey([{ q1: 5, q2: 4, q3: 4, q4: 4, q5: 5, masukan: "Waktu pas" }, { q1: 4, q2: 4, q3: 5, q4: 3, q5: 4 }, { q1: 5, q2: 5, q3: 4, q4: 4, q5: 5 }], 16),
    foto: [1, 2, 3, 4, 5].map((i) => ({ key: "f" + i, caption: "Dokumentasi " + i })), materiPdf: [], disetujuiAt: new Date().toISOString(),
  };
  const t0 = Date.now();
  const d = await buatPdfDraft(s, async () => img);
  console.log("draft", d.halaman, "halaman", d.bytes.length, "byte", Date.now() - t0, "ms", JSON.stringify(d.kotak));
  writeFileSync("/tmp/draft.pdf", d.bytes);
  const f = await buatPdfFinal(d.bytes, [
    { posisi: posisiDariKotak(d.kotak.penyetuju), tanggal: "8 Desember 2026", verUrl: urlVerifikasi(s.kodeVerifikasi, "S1"), nama: "Agus", jabatan: "Direktur" },
    { posisi: posisiDariKotak(d.kotak.notulis), tanggal: "8 Desember 2026", verUrl: urlVerifikasi(s.kodeVerifikasi, "S2"), nama: "Indra", jabatan: "Notulis" },
  ]);
  writeFileSync("/tmp/final.pdf", f);
  console.log("final", f.length);
}
main().catch((e) => { console.error(e); process.exit(1); });
