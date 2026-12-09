import { Types } from "@/lib/odm";
import { Rapat, Kehadiran, SurveyToken, Unit, User } from "@/models";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/auth";
import { presensiAktif, alasanTutup, surveyMasihBuka } from "@/lib/presensi";
import { cekOtomatis } from "@/lib/status";
import { labelSurvey } from "@/lib/survey";

/** Presensi dan survey lewat QR WAJIB login: link /h/<token> hanya dipakai setelah masuk dengan akun. */
export async function rapatDariToken(token: string) {
  if (!/^[0-9A-Za-z]{8,32}$/.test(token)) throw new HttpError(404, "Link presensi tidak valid.");
  const r = await Rapat.findOne({ "presensi.token": token });
  if (!r) throw new HttpError(404, "Link presensi tidak valid atau sudah diganti.");
  if (await cekOtomatis(r)) r.status = "berlangsung";
  return r;
}

/** Check-in akun ini pada rapat tersebut (satu akun, satu check-in). */
export function kehadiranAkun(rapatId: Types.ObjectId, userId: string) {
  return Kehadiran.findOne({ rapatId, userId: new Types.ObjectId(userId), dihapus: null }).sort({ checkInAt: -1 }).lean();
}

export async function statusPublik(token: string, u: SessionUser) {
  const r = await rapatDariToken(token);
  const unit = await Unit.findById(r.unitId).lean();
  const akun = await User.findById(u.id, { nip: 1 }).lean();
  const unitAkun = u.unitId === String(r.unitId) ? unit : await Unit.findById(u.unitId, { nama: 1 }).lean();
  const aktif = presensiAktif(r.presensi ?? {}, r.status);
  const h = await kehadiranAkun(r._id, u.id);
  let survey: "belum" | "sudah" | "tutup" | "nonaktif" = "nonaktif";
  if (h && r.opsi?.survey !== false) {
    const st = await SurveyToken.findOne({ kehadiranId: h._id }).lean();
    if (st) {
      survey = st.dipakaiAt || st.dilewati ? "sudah" : surveyMasihBuka(r.selesai) ? "belum" : "tutup";
      if (st.dilewati && surveyMasihBuka(r.selesai) && !st.dipakaiAt) survey = "belum";
    }
  }
  return {
    rapat: {
      namaRtm: r.namaRtm,
      unit: unit?.nama ?? "",
      mulai: r.mulai,
      selesai: r.selesai,
      tempat: r.tempat?.jenis === "zoom" ? "Zoom" : r.tempat?.jenis === "hybrid" ? `${r.tempat?.ruang || "Ruang"} + Zoom` : r.tempat?.ruang || "-",
      ttdPeserta: !!r.opsi?.ttdPeserta,
      survey: r.opsi?.survey !== false,
    },
    pengguna: { nama: u.nama, jabatan: u.jabatan, unit: unitAkun?.nama ?? "", email: u.email, nip: akun?.nip ?? "" },
    aktif,
    alasan: aktif ? null : alasanTutup(r.presensi ?? {}, r.status),
    sudah: h ? { nama: h.nama, checkInAt: h.checkInAt } : null,
    survey,
    pertanyaan: labelSurvey(r.surveyLabel),
  };
}
export type StatusPublik = Awaited<ReturnType<typeof statusPublik>>;
