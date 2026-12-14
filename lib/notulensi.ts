import { poinOf } from "@/models";
import { dateToWibYmd } from "@/lib/time";
import type { PoinGabung } from "@/lib/gabung-notulensi";

/** Bentuk poin untuk editor di browser (target yyyy-mm-dd WIB). Dipakai halaman rapat dan respons konflik autosave. */
export function poinKeKlien(r: { poin?: unknown }): PoinGabung[] {
  return poinOf(r).map((p) => ({
    _id: String(p._id),
    key: String(p._id),
    topik: p.topik ?? "",
    pembahasan: p.pembahasan ?? "",
    klasifikasiNo: p.klasifikasiNo ?? null,
    rencanaTindakan: p.rencanaTindakan ?? "",
    luaran: p.luaran ?? "",
    pic: { userId: p.pic?.userId ? String(p.pic.userId) : null, nama: p.pic?.nama ?? "", email: p.pic?.email ?? "", kehadiranId: p.pic?.kehadiranId ? String(p.pic.kehadiranId) : null },
    target: p.target ? dateToWibYmd(p.target) : null,
    status: p.status ?? "Open",
    asalPoinId: p.asalPoinId ? String(p.asalPoinId) : null,
  }));
}
