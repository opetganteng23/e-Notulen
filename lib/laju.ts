import { BatasLaju } from "@/models";
import { batasLaju } from "@/lib/presensi";

/**
 * Pembatas laju yang berlaku di semua instance server (NFR-2), memakai penghitung jendela tetap di Postgres (Neon).
 * Di Vercel tiap fungsi bisa berjalan di instance berbeda, sehingga pembatas di memori saja bisa ditembus.
 * Satu operasi atomik per panggilan ($inc + upsert); baris kedaluwarsa dibersihkan sesekali (pengganti indeks TTL).
 * Bila database bermasalah, jatuh ke pembatas di memori agar presensi tetap jalan.
 */
export async function batasLajuBersama(kunci: string, maks: number, perMs: number, now = Date.now()): Promise<boolean> {
  const jendela = Math.floor(now / perMs);
  const _id = `${kunci}:${jendela}`;
  const exp = new Date((jendela + 2) * perMs);
  for (let coba = 0; coba < 2; coba++) {
    try {
      const d = await BatasLaju.findOneAndUpdate({ _id }, { $inc: { n: 1 }, $setOnInsert: { exp } }, { upsert: true, returnDocument: "after", lean: true });
      if (Math.random() < 0.01) BatasLaju.deleteMany({ exp: { $lt: new Date() } }).catch(() => {});
      return (d?.n ?? 1) <= maks;
    } catch (e) {
      // Dua upsert bersamaan untuk kunci baru bisa bentrok (kode 11000); ulangi sekali, lalu sudah pasti ada.
      if ((e as { code?: number }).code === 11000 && coba === 0) continue;
      console.error("batasLajuBersama gagal, memakai pembatas memori:", (e as Error).message);
      return batasLaju(kunci, maks, perMs, now);
    }
  }
  return batasLaju(kunci, maks, perMs, now);
}
