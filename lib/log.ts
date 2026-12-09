import { Log } from "@/models";
import type { Types } from "@/lib/odm";

type Entri = { rapatId?: Types.ObjectId | string | null; userId?: Types.ObjectId | string | null; aktor: string; aksi: string; detail?: string };

export async function catat(p: Entri) {
  await Log.create({ rapatId: p.rapatId ?? null, userId: p.userId ?? null, aktor: p.aktor, aksi: p.aksi, detail: p.detail ?? "" });
}

/**
 * Seperti catat(), tetapi untuk perubahan beruntun dari autosave (NFR-5): entri dengan detail yang sama dari
 * pengguna yang sama dalam `jedaMs` terakhir tidak ditulis ulang. Log tetap append-only (tidak ada entri yang diubah);
 * yang dilewati hanya duplikat persis, misalnya saat notulis masih mengetik di kolom pembahasan yang sama.
 */
export async function catatRingkas(p: Entri, jedaMs = 5 * 60_000) {
  const sejak = new Date(Date.now() - jedaMs);
  const sama = await Log.exists({ rapatId: p.rapatId ?? null, userId: p.userId ?? null, aksi: p.aksi, detail: p.detail ?? "", at: { $gte: sejak } });
  if (sama) return false;
  await catat(p);
  return true;
}
