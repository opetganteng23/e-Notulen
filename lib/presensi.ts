/** Logika presensi yang murni (mudah diuji). */
import { fmtWaktu } from "@/lib/time";

export const MENIT = 60_000;
export const SURVEY_BATAS_JAM = 24;

export function jendelaDefault(mulai: Date, selesai: Date) {
  return { bukaAt: new Date(mulai.getTime() - 30 * MENIT), tutupAt: new Date(selesai.getTime() + 30 * MENIT) };
}

/**
 * FR-B2: validasi jam buka/tutup QR yang diatur admin. Jendela harus beririsan dengan jam rapat
 * dan tidak lebih dari 24 jam sebelum mulai / sesudah selesai. Mengembalikan pesan galat atau null.
 */
export function cekJendela(buka: Date, tutup: Date, mulai: Date, selesai: Date) {
  if (Number.isNaN(buka.getTime()) || Number.isNaN(tutup.getTime())) return "Jam buka/tutup tidak valid.";
  if (tutup <= buka) return "Jam tutup harus setelah jam buka.";
  if (buka > selesai) return "QR harus dibuka sebelum rapat selesai.";
  if (tutup < mulai) return "QR harus ditutup setelah rapat dimulai.";
  if (buka.getTime() < mulai.getTime() - 24 * 60 * MENIT) return "Jam buka paling awal 24 jam sebelum rapat.";
  if (tutup.getTime() > selesai.getTime() + 24 * 60 * MENIT) return "Jam tutup paling lambat 24 jam setelah rapat.";
  return null;
}

type PresensiState = { bukaAt?: Date | null; tutupAt?: Date | null; override?: string | null };

/** Status presensi: aktif bila override "buka", atau "auto" dan sekarang di dalam jendela. Status rapat ikut menentukan. */
export function presensiAktif(p: PresensiState, statusRapat: string, now = new Date()) {
  if (!["draft", "berlangsung"].includes(statusRapat)) return false;
  if (p.override === "tutup") return false;
  if (p.override === "buka") return true;
  if (!p.bukaAt || !p.tutupAt) return false;
  return now >= p.bukaAt && now <= p.tutupAt;
}

export function alasanTutup(p: PresensiState, statusRapat: string, now = new Date()) {
  if (!["draft", "berlangsung"].includes(statusRapat)) return "Presensi sudah ditutup karena notulensi sedang direview.";
  if (p.override === "tutup") return "Presensi ditutup oleh admin.";
  if (p.bukaAt && now < p.bukaAt) return `Presensi belum dibuka. QR aktif mulai ${fmtWaktu(p.bukaAt)} WIB.`;
  return "Presensi sudah ditutup.";
}

const rapikan = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Kunci duplikat per rapat (FR-B6), dengan fallback untuk tamu tanpa NIP. */
export function buatIdKey(p: { kategori: string; idNomor?: string; email?: string; nama: string; unit?: string }) {
  const id = (p.idNomor ?? "").toUpperCase().replace(/[\s.\-/]/g, "");
  if (p.kategori === "internal" && id) return id;
  if (id) return `ext:${id}`;
  const email = (p.email ?? "").trim().toLowerCase();
  if (email) return `ext:${email}`;
  return `tamu:${rapikan(p.nama)}|${rapikan(p.unit ?? "")}`;
}

/** Survey masih boleh diisi sampai 24 jam setelah rapat selesai (FR-I4). */
export function surveyMasihBuka(selesai: Date, now = new Date()) {
  return now.getTime() <= selesai.getTime() + SURVEY_BATAS_JAM * 60 * MENIT;
}

/** Pembatas laju sederhana per kunci di memori (per instance). Cadangan bila database bermasalah; lihat lib/laju.ts. */
const buckets = new Map<string, number[]>();
export function batasLaju(kunci: string, maks: number, perMs: number, now = Date.now()) {
  const arr = (buckets.get(kunci) ?? []).filter((t) => now - t < perMs);
  if (arr.length >= maks) {
    buckets.set(kunci, arr);
    return false;
  }
  arr.push(now);
  buckets.set(kunci, arr);
  if (buckets.size > 5000) for (const k of buckets.keys()) { buckets.delete(k); if (buckets.size < 2500) break; }
  return true;
}
