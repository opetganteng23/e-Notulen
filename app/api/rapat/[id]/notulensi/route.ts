import { Types } from "@/lib/odm";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { notulensiInput } from "@/lib/validasi";
import { Rapat } from "@/models";
import { rapatUntuk } from "@/lib/rapat";
import { catatRingkas } from "@/lib/log";
import { ringkasPerubahanNotulensi } from "@/lib/perubahan";

/** Autosave notulensi. Hanya saat Draft/Berlangsung; notulis rapat atau admin unit. */
export const PUT = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id, "edit");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Notulensi terkunci (sedang direview atau sudah final).");
  const b = notulensiInput.parse(await req.json());
  const valid = new Set(r.materi ?? []);
  const poin = b.poin.map((p, i) => ({
    _id: p._id && Types.ObjectId.isValid(p._id) ? new Types.ObjectId(p._id) : new Types.ObjectId(),
    no: i + 1,
    topik: p.topik,
    pembahasan: p.pembahasan,
    klasifikasiNo: p.klasifikasiNo && valid.has(p.klasifikasiNo) ? p.klasifikasiNo : null,
    rencanaTindakan: p.rencanaTindakan,
    luaran: p.luaran,
    pic: {
      userId: p.pic.userId && Types.ObjectId.isValid(p.pic.userId) ? new Types.ObjectId(p.pic.userId) : null,
      nama: p.pic.nama,
      email: p.pic.email,
      kehadiranId: p.pic.kehadiranId && Types.ObjectId.isValid(p.pic.kehadiranId) ? new Types.ObjectId(p.pic.kehadiranId) : null,
    },
    target: p.target ? new Date(p.target) : null,
    status: p.status,
    asalPoinId: p.asalPoinId && Types.ObjectId.isValid(p.asalPoinId) ? new Types.ObjectId(p.asalPoinId) : null,
  }));
  const now = new Date();
  const upd = await Rapat.findOneAndUpdate(
    { _id: r._id, status: { $in: ["draft", "berlangsung"] } },
    { $set: { poin, ringkasan: b.ringkasan, notulensiUpdatedAt: now } },
    { returnDocument: "after" },
  );
  if (!upd) throw new HttpError(409, "Notulensi terkunci.");
  // NFR-5: catat apa yang berubah (bukan isinya), dirangkum agar autosave tidak membanjiri log.
  const ubah = ringkasPerubahanNotulensi({ ringkasan: r.ringkasan, poin: (r.poin ?? []) as never[] }, { ringkasan: b.ringkasan, poin });
  if (ubah.length) {
    const detail = `Notulensi diubah: ${ubah.join("; ")}`;
    await catatRingkas({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "notulensi", detail: detail.length > 1000 ? detail.slice(0, 999) + "…" : detail });
  }
  return ok({ savedAt: now.toISOString(), ids: (upd.poin as unknown as { _id: unknown }[]).map((p) => String(p._id)) });
});
