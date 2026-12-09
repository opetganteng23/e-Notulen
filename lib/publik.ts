import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { Rapat, Kehadiran, SurveyToken, Unit } from "@/models";
import { HttpError } from "@/lib/http";
import { presensiAktif, alasanTutup, surveyMasihBuka } from "@/lib/presensi";
import { cekOtomatis } from "@/lib/status";
import { labelSurvey } from "@/lib/survey";
import { bukaSesiPeserta, sesiPeserta } from "@/lib/peserta";

export const DEVICE_COOKIE = "enot_dev";
export const svCookie = (rapatId: string) => `enot_sv_${rapatId}`;

/** Ambil/pasang cookie perangkat (httpOnly, 1 tahun). */
export async function deviceId() {
  const c = await cookies();
  let d = c.get(DEVICE_COOKIE)?.value;
  if (!d || !/^[0-9a-f-]{36}$/.test(d)) {
    d = randomUUID();
    c.set(DEVICE_COOKIE, d, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 365 * 24 * 3600 });
  }
  return d;
}

export async function rapatDariToken(token: string) {
  if (!/^[0-9A-Za-z]{8,32}$/.test(token)) throw new HttpError(404, "Link presensi tidak valid.");
  const r = await Rapat.findOne({ "presensi.token": token });
  if (!r) throw new HttpError(404, "Link presensi tidak valid atau sudah diganti.");
  if (await cekOtomatis(r)) r.status = "berlangsung";
  return r;
}

export async function statusPublik(token: string) {
  const r = await rapatDariToken(token);
  const dev = await deviceId();
  const c = await cookies();
  const unit = await Unit.findById(r.unitId).lean();
  const aktif = presensiAktif(r.presensi ?? {}, r.status);
  // Check-in terakhir dari perangkat ini untuk rapat ini
  const h = await Kehadiran.findOne({ rapatId: r._id, deviceId: dev, dihapus: null }).sort({ checkInAt: -1 }).lean();
  let survey: "belum" | "sudah" | "tutup" | "nonaktif" = "nonaktif";
  if (h && r.opsi?.survey !== false) {
    const st = await SurveyToken.findOne({ kehadiranId: h._id }).lean();
    if (st) {
      c.set(svCookie(String(r._id)), String(st._id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 48 * 3600 });
      survey = st.dipakaiAt || st.dilewati ? "sudah" : surveyMasihBuka(r.selesai) ? "belum" : "tutup";
      if (st.dilewati && surveyMasihBuka(r.selesai) && !st.dipakaiAt) survey = "belum";
    }
  }
  // Perangkat yang sudah check-in mendapat (kembali) sesi baca untuk rapat ini saja.
  if (h && !(await sesiPeserta(String(r._id)))) await bukaSesiPeserta(String(r._id), String(h._id), r.selesai);
  return {
    rapat: {
      id: String(r._id),
      namaRtm: r.namaRtm,
      unit: unit?.nama ?? "",
      mulai: r.mulai,
      selesai: r.selesai,
      tempat: r.tempat?.jenis === "zoom" ? "Zoom" : r.tempat?.jenis === "hybrid" ? `${r.tempat?.ruang || "Ruang"} + Zoom` : r.tempat?.ruang || "-",
      ttdPeserta: !!r.opsi?.ttdPeserta,
      survey: r.opsi?.survey !== false,
    },
    aktif,
    alasan: aktif ? null : alasanTutup(r.presensi ?? {}, r.status),
    sudah: h ? { nama: h.nama, checkInAt: h.checkInAt } : null,
    survey,
    pertanyaan: labelSurvey(r.surveyLabel),
  };
}
export type StatusPublik = Awaited<ReturnType<typeof statusPublik>>;
