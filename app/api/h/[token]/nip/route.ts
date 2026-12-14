import { db } from "@/lib/db";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran, Unit, User } from "@/models";
import { buatIdKey, presensiAktif } from "@/lib/presensi";
import { batasLajuBersama } from "@/lib/laju";
import { deviceId, rapatDariToken } from "@/lib/publik";

/**
 * Isi otomatis dari NIP (FR-B5) untuk peserta internal.
 * Hanya cocok persis (bukan pencarian awalan), hanya saat presensi aktif, dibatasi per perangkat,
 * dan hanya mengembalikan nama, jabatan, unit (tanpa email/TTD) untuk menekan risiko penelusuran data.
 */
export const GET = route<{ token: string }>(async (req, { params }) => {
  const { token } = await params;
  const raw = (new URL(req.url).searchParams.get("id") ?? "").trim().slice(0, 40);
  const key = buatIdKey({ kategori: "internal", idNomor: raw, nama: "" });
  const none = ok({ data: null }, { headers: { "Cache-Control": "no-store" } });
  if (raw.length < 5 || !/^[A-Z0-9]+$/.test(key)) return none;
  await db();
  const r = await rapatDariToken(token);
  if (!presensiAktif(r.presensi ?? {}, r.status)) return none;
  const dev = await deviceId();
  if (!(await batasLajuBersama(`nip:${dev}`, 10, 60_000)) || !(await batasLajuBersama(`niptok:${token}`, 600, 60_000))) throw new HttpError(429, "Terlalu banyak percobaan. Isi data secara manual.");

  const usr = await User.findOne({ nip: { $in: [...new Set([raw, key])] }, aktif: true }, { nama: 1, jabatan: 1, unitId: 1 }).lean();
  if (usr) {
    const unit = await Unit.findById(usr.unitId, { nama: 1 }).lean();
    return ok({ data: { nama: usr.nama, jabatan: usr.jabatan ?? "", unit: unit?.nama ?? "" } }, { headers: { "Cache-Control": "no-store" } });
  }
  const h = await Kehadiran.findOne({ idKey: key, kategori: "internal", dihapus: null }, { nama: 1, jabatan: 1, unit: 1 }).sort({ checkInAt: -1 }).lean();
  if (!h) return none;
  return ok({ data: { nama: h.nama, jabatan: h.jabatan ?? "", unit: h.unit ?? "" } }, { headers: { "Cache-Control": "no-store" } });
});
