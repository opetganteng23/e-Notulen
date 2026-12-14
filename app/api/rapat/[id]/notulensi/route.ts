import { Types } from "@/lib/odm";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { notulensiInput } from "@/lib/validasi";
import { Rapat } from "@/models";
import { rapatUntuk } from "@/lib/rapat";
import { catatRingkas } from "@/lib/log";
import { ringkasPerubahanNotulensi } from "@/lib/perubahan";
import { poinKeKlien } from "@/lib/notulensi";

/** Versi notulensi tersimpan; rapat lama tanpa field dianggap 0. */
const versiDari = (r: { notulensiVersi?: number | null }) => r.notulensiVersi ?? 0;

/** Autosave notulensi. Hanya saat Draft/Berlangsung; notulis rapat atau admin unit. */
export const PUT = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id, "edit");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Notulensi terkunci (sedang direview atau sudah final).");
  const b = notulensiInput.parse(await req.json());
  // BUG-P1-010: tolak simpanan yang berangkat dari versi lama, kirim isi server agar browser menggabungkan per poin.
  const konflik = () =>
    ok(
      { error: "Notulensi baru saja diubah pengguna lain.", konflik: true, server: { poin: poinKeKlien(r), ringkasan: r.ringkasan ?? "", versi: versiDari(r), savedAt: r.notulensiUpdatedAt ? new Date(r.notulensiUpdatedAt).toISOString() : null } },
      { status: 409 },
    );
  if (b.basisVersi !== undefined && b.basisVersi !== versiDari(r)) return konflik();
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
  const versi = versiDari(r);
  const upd = await Rapat.findOneAndUpdate(
    // Filter versi membuat simpan atomik: dua simpanan bersamaan dari versi yang sama, hanya satu yang lolos.
    { _id: r._id, status: { $in: ["draft", "berlangsung"] }, notulensiVersi: versi === 0 ? { $in: [0, null] } : versi },
    { $set: { poin, ringkasan: b.ringkasan, notulensiUpdatedAt: now, notulensiVersi: versi + 1 } },
    { returnDocument: "after" },
  );
  if (!upd) {
    const kini = await Rapat.findById(r._id).lean();
    if (kini && ["draft", "berlangsung"].includes(kini.status) && b.basisVersi !== undefined) {
      Object.assign(r, kini);
      return konflik();
    }
    throw new HttpError(409, "Notulensi terkunci atau baru saja diubah. Muat ulang halaman.");
  }
  // NFR-5: catat apa yang berubah (bukan isinya), dirangkum agar autosave tidak membanjiri log.
  const ubah = ringkasPerubahanNotulensi({ ringkasan: r.ringkasan, poin: (r.poin ?? []) as never[] }, { ringkasan: b.ringkasan, poin });
  if (ubah.length) {
    const detail = `Notulensi diubah: ${ubah.join("; ")}`;
    await catatRingkas({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "notulensi", detail: detail.length > 1000 ? detail.slice(0, 999) + "…" : detail });
  }
  return ok({ savedAt: now.toISOString(), versi: versi + 1, ids: (upd.poin as unknown as { _id: unknown }[]).map((p) => String(p._id)) });
});
