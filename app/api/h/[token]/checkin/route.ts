import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran, SurveyToken, Unit, User } from "@/models";
import { Types } from "@/lib/odm";
import { checkinAkunInput } from "@/lib/validasi";
import { presensiAktif, alasanTutup } from "@/lib/presensi";
import { batasLajuBersama } from "@/lib/laju";
import { kehadiranAkun, rapatDariToken } from "@/lib/publik";
import { simpanFile } from "@/lib/storage";
import { fmtJam } from "@/lib/time";

/** Check-in memakai identitas AKUN yang login (nama, NIP, jabatan, unit, email diambil dari akun, bukan dari isian bebas). */
export const POST = route<{ token: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { token } = await params;
  await db();
  const r = await rapatDariToken(token);
  if (!presensiAktif(r.presensi ?? {}, r.status)) throw new HttpError(403, alasanTutup(r.presensi ?? {}, r.status));
  if (!(await batasLajuBersama(`ci:${u.id}`, 10, 60_000)) || !(await batasLajuBersama(`tok:${token}`, 600, 60_000))) throw new HttpError(429, "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.");
  const b = checkinAkunInput.parse(await req.json().catch(() => ({})));
  if (b.website) throw new HttpError(400, "Permintaan ditolak.");
  if (r.opsi?.ttdPeserta && !b.ttd) throw new HttpError(400, "Tanda tangan wajib diisi.");

  const ada = await kehadiranAkun(r._id, u.id);
  if (ada) return ok({ status: "sudah", checkInAt: ada.checkInAt, pesan: `Anda sudah tercatat pukul ${fmtJam(ada.checkInAt!)}.` });

  const akun = await User.findById(u.id, { nip: 1, unitId: 1 }).lean();
  const unit = await Unit.findById(u.unitId, { nama: 1 }).lean();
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
    h = await Kehadiran.create({
      rapatId: r._id,
      userId: new Types.ObjectId(u.id),
      kategori: akun?.nip ? "internal" : "tamu",
      nama: u.nama,
      idNomor: akun?.nip ?? "",
      idKey: `akun:${u.id}`,
      jabatan: u.jabatan,
      unit: unit?.nama ?? "",
      email: u.email,
      ttdKey,
      sumber: "qr",
    });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) {
      const x = await kehadiranAkun(r._id, u.id);
      return ok({ status: "sudah", checkInAt: x?.checkInAt, pesan: "Anda sudah tercatat." });
    }
    throw e;
  }
  if (r.opsi?.survey !== false) await SurveyToken.create({ rapatId: r._id, kehadiranId: h._id });
  return ok({ status: "baru", checkInAt: h.checkInAt });
});
