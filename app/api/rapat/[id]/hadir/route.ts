import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran } from "@/models";
import { bolehDataPribadi, bolehEdit, rapatUntuk, samarkanId } from "@/lib/rapat";
import { buatIdKey } from "@/lib/presensi";
import { checkinInput } from "@/lib/validasi";
import { catat } from "@/lib/log";

export const GET = route<{ id: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  const list = await Kehadiran.find({ rapatId: r._id, dihapus: null }).sort({ checkInAt: 1 }).lean();
  const pribadi = bolehDataPribadi(u, r);
  return ok({
    total: list.length,
    pribadi,
    list: list.map((h) => ({
      id: String(h._id),
      nama: h.nama,
      idNomor: pribadi ? h.idNomor : samarkanId(h.idNomor),
      jabatan: h.jabatan,
      unit: h.unit,
      email: pribadi ? h.email : "",
      kategori: h.kategori,
      checkInAt: h.checkInAt,
      sumber: h.sumber,
      perangkatSama: h.perangkatSama,
      ttd: pribadi && !!h.ttdKey,
    })),
  });
});

/** Tambah peserta manual (FR-B8). */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  if (!bolehEdit(u, r)) throw new HttpError(403, "Hanya notulis rapat atau admin.");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Daftar hadir terkunci.");
  const b = checkinInput.parse(await req.json());
  const idKey = buatIdKey(b);
  try {
    await Kehadiran.create({ rapatId: r._id, kategori: b.kategori, nama: b.nama, idNomor: b.idNomor, idKey, jabatan: b.jabatan, unit: b.unit, email: b.email, sumber: "manual" });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "Peserta ini sudah tercatat.");
    throw e;
  }
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "hadir", detail: `Input manual: ${b.nama}` });
  return ok();
});
