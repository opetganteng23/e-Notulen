import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran, SurveyToken } from "@/models";
import { checkinInput } from "@/lib/validasi";
import { buatIdKey, presensiAktif, alasanTutup } from "@/lib/presensi";
import { batasLajuBersama } from "@/lib/laju";
import { deviceId, rapatDariToken, svCookie } from "@/lib/publik";
import { getUser } from "@/lib/auth";
import { Types } from "@/lib/odm";
import { bukaSesiPeserta } from "@/lib/peserta";
import { simpanFile } from "@/lib/storage";
import { fmtJam } from "@/lib/time";

export const POST = route<{ token: string }>(async (req, { params }) => {
  const { token } = await params;
  await db();
  const r = await rapatDariToken(token);
  if (!presensiAktif(r.presensi ?? {}, r.status)) throw new HttpError(403, alasanTutup(r.presensi ?? {}, r.status));
  const dev = await deviceId();
  // Batas laju per token & per perangkat, bukan per IP (peserta kampus berbagi IP)
  if (!(await batasLajuBersama(`dev:${dev}`, 5, 60_000)) || !(await batasLajuBersama(`tok:${token}`, 600, 60_000))) throw new HttpError(429, "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.");
  const b = checkinInput.parse(await req.json());
  if (b.website) throw new HttpError(400, "Permintaan ditolak.");
  if (r.opsi?.ttdPeserta && !b.ttd) throw new HttpError(400, "Tanda tangan wajib diisi.");
  const idKey = buatIdKey(b);

  const ada = await Kehadiran.findOne({ rapatId: r._id, idKey, dihapus: null }).lean();
  if (ada) {
    // Idempoten: tidak membuka data entri lain selain jam check-in.
    // Sesi baca hanya dipulihkan dari perangkat yang sama dengan check-in awal (bukan dari siapa pun yang tahu NIP/nama).
    if (ada.deviceId && ada.deviceId === dev) await bukaSesiPeserta(String(r._id), String(ada._id), r.selesai);
    return ok({ status: "sudah", checkInAt: ada.checkInAt, pesan: `Anda sudah tercatat pukul ${fmtJam(ada.checkInAt!)}.` });
  }
  const perangkatSama = !!(await Kehadiran.exists({ rapatId: r._id, deviceId: dev, dihapus: null }));
  let ttdKey: string | null = null;
  if (b.ttd) {
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(b.ttd);
    if (!m) throw new HttpError(400, "Format tanda tangan tidak valid.");
    const buf = Buffer.from(m[1], "base64");
    if (buf.length > 250_000 || buf.subarray(1, 4).toString() !== "PNG") throw new HttpError(400, "Tanda tangan tidak valid.");
    ttdKey = await simpanFile(`rapat/${r._id}/ttd`, "ttd.png", buf, "image/png");
  }
  let h;
  try {
    const akun = await getUser(); // staf yang sedang login: tautkan ke akunnya
    h = await Kehadiran.create({ rapatId: r._id, userId: akun ? new Types.ObjectId(akun.id) : null, kategori: b.kategori, nama: b.nama, idNomor: b.idNomor, idKey, jabatan: b.jabatan, unit: b.unit, email: b.email, ttdKey, sumber: "qr", deviceId: dev, perangkatSama });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) {
      const x = await Kehadiran.findOne({ rapatId: r._id, idKey, dihapus: null }).lean();
      return ok({ status: "sudah", checkInAt: x?.checkInAt, pesan: "Anda sudah tercatat." });
    }
    throw e;
  }
  if (r.opsi?.survey !== false) {
    const st = await SurveyToken.create({ rapatId: r._id, kehadiranId: h._id });
    (await cookies()).set(svCookie(String(r._id)), String(st._id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 48 * 3600 });
  }
  await bukaSesiPeserta(String(r._id), String(h._id), r.selesai);
  return ok({ status: "baru", checkInAt: h.checkInAt });
});
