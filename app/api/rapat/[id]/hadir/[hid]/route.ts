import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran } from "@/models";
import { isAdminUnit, oid, rapatUntuk } from "@/lib/rapat";
import { buatIdKey } from "@/lib/presensi";
import { catat } from "@/lib/log";

/** Hapus/koreksi entri: hanya admin unit, alasan wajib, tercatat di log (FR-B9). */
export const DELETE = route<{ id: string; hid: string }>(async (req, { params }) => {
  const u = await requireApiUser(["admin"]);
  const { id, hid } = await params;
  const { alasan } = z.object({ alasan: z.string().trim().min(3, "Alasan wajib diisi").max(500) }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  if (!isAdminUnit(u, r)) throw new HttpError(403, "Hanya admin unit.");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Daftar hadir terkunci. Buka revisi dulu.");
  const h = await Kehadiran.findOneAndUpdate({ _id: oid(hid), rapatId: r._id, dihapus: null }, { $set: { dihapus: { oleh: u.nama, alasan, at: new Date() } } });
  if (!h) throw new HttpError(404, "Entri tidak ditemukan.");
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "hadir_hapus", detail: `Hapus ${h.nama}: ${alasan}` });
  return ok();
});

export const PATCH = route<{ id: string; hid: string }>(async (req, { params }) => {
  const u = await requireApiUser(["admin"]);
  const { id, hid } = await params;
  const b = z
    .object({ nama: z.string().trim().min(2).max(120), idNomor: z.string().trim().max(40), jabatan: z.string().trim().max(120), unit: z.string().trim().max(160), alasan: z.string().trim().min(3).max(500) })
    .parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id);
  if (!isAdminUnit(u, r)) throw new HttpError(403, "Hanya admin unit.");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Daftar hadir terkunci. Buka revisi dulu.");
  const h = await Kehadiran.findOne({ _id: oid(hid), rapatId: r._id, dihapus: null });
  if (!h) throw new HttpError(404, "Entri tidak ditemukan.");
  const sebelum = `${h.nama} / ${h.idNomor}`;
  h.nama = b.nama;
  h.idNomor = b.idNomor;
  h.jabatan = b.jabatan;
  h.unit = b.unit;
  h.idKey = buatIdKey({ kategori: h.kategori!, idNomor: b.idNomor, email: h.email ?? "", nama: b.nama, unit: b.unit });
  try {
    await h.save();
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "Koreksi bentrok dengan peserta lain yang sudah tercatat.");
    throw e;
  }
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "hadir_koreksi", detail: `Koreksi ${sebelum} menjadi ${b.nama} / ${b.idNomor}: ${b.alasan}` });
  return ok();
});
