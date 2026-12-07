import { z } from "zod";
import { db } from "@/lib/db";
import { punya, requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Rapat, TindakLanjut, poinOf } from "@/models";
import { bolehLihat, isAdminUnit, isNotulis, oid } from "@/lib/rapat";
import { catat } from "@/lib/log";

/** Update tindak lanjut (FR-G2): tidak mengubah poin yang terkunci di PDF, hanya menambah riwayat. */
export const POST = route(async (req) => {
  const u = await requireApiUser();
  const b = z.object({ rapatId: z.string(), poinId: z.string(), status: z.enum(["Open", "On Progress", "Selesai"]), catatan: z.string().max(2000).default("") }).parse(await req.json());
  await db();
  const r = await Rapat.findById(oid(b.rapatId)).lean();
  if (!r || !bolehLihat(u, r)) throw new HttpError(404, "Rapat tidak ditemukan.");
  if (!["menunggu_ttd", "closed"].includes(r.status)) throw new HttpError(409, "Tindak lanjut dicatat setelah notulensi disetujui. Sebelum itu ubah langsung di notulensi.");
  const p = poinOf(r).find((x) => String(x._id) === b.poinId);
  if (!p) throw new HttpError(404, "Poin tidak ditemukan.");
  const pic = p.pic?.userId && String(p.pic.userId) === u.id;
  if (!pic && !isNotulis(u, r) && !isAdminUnit(u, r)) throw new HttpError(403, "Hanya PIC poin ini, notulis, atau admin yang bisa memperbarui.");
  if (punya(u, "auditor") && !pic && !isAdminUnit(u, r) && !isNotulis(u, r)) throw new HttpError(403, "Auditor hanya membaca.");
  await TindakLanjut.create({ rapatId: r._id, poinId: p._id, status: b.status, catatan: b.catatan, oleh: pic ? u.nama : `${u.nama} (atas nama PIC ${p.pic?.nama || ""})` });
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "tindak_lanjut", detail: `Poin "${p.topik}": ${b.status}${b.catatan ? ` · ${b.catatan}` : ""}` });
  return ok();
});
