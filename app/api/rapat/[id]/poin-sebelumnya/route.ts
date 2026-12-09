import type { Types } from "@/lib/odm";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";
import { Rapat, poinOf } from "@/models";
import { rapatUntuk } from "@/lib/rapat";
import { statusTerkini } from "@/lib/tindak";
import { dateToWibYmd } from "@/lib/time";

/** FR-C6: poin yang belum Selesai dari RTM sebelumnya (unit sama, sudah final). */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id, "edit");
  const prev = await Rapat.findOne({ unitId: r.unitId, _id: { $ne: r._id }, status: { $in: ["menunggu_ttd", "closed"] }, mulai: { $lt: r.mulai } }).sort({ mulai: -1 }).lean();
  if (!prev) return ok({ poin: [], sumber: null });
  const pp = poinOf(prev);
  const st = await statusTerkini(pp.map((p) => p._id as Types.ObjectId));
  const poin = pp
    .map((p) => ({ p, status: st.get(String(p._id))?.status ?? p.status ?? "Open" }))
    .filter((x) => x.status !== "Selesai")
    .map(({ p, status }) => ({
      topik: p.topik ?? "",
      pembahasan: `[Lanjutan ${prev.namaRtm}] ${p.pembahasan ?? ""}`.trim(),
      klasifikasiNo: (r.materi ?? []).includes(1) ? 1 : null,
      rencanaTindakan: p.rencanaTindakan ?? "",
      luaran: p.luaran ?? "",
      pic: { userId: p.pic?.userId ? String(p.pic.userId) : null, nama: p.pic?.nama ?? "", email: p.pic?.email ?? "", kehadiranId: null },
      target: p.target ? dateToWibYmd(p.target) : null,
      status,
      asalPoinId: String(p._id),
    }));
  return ok({ poin, sumber: prev.namaRtm });
});
