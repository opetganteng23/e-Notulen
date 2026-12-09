import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { SurveyRespon, SurveyToken } from "@/models";
import { surveyInput } from "@/lib/validasi";
import { surveyMasihBuka } from "@/lib/presensi";
import { kehadiranAkun, rapatDariToken } from "@/lib/publik";
import { bulatkanKeJam } from "@/lib/survey";

/** Simpan survey TANPA tautan ke peserta. Login + check-in hanya dipakai untuk mencegah respon ganda. */
export const POST = route<{ token: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { token } = await params;
  await db();
  const r = await rapatDariToken(token);
  if (r.opsi?.survey === false) throw new HttpError(404, "Survey tidak aktif.");
  if (!surveyMasihBuka(r.selesai)) throw new HttpError(403, "Survey sudah ditutup (lebih dari 24 jam setelah rapat).");
  const h = await kehadiranAkun(r._id, u.id);
  if (!h) throw new HttpError(403, "Silakan isi daftar hadir dulu.");
  const st0 = await SurveyToken.findOne({ rapatId: r._id, kehadiranId: h._id }).lean();
  if (!st0) throw new HttpError(403, "Survey tidak tersedia untuk kehadiran ini.");
  const stId = st0._id;
  const body = await req.json();
  if (body?.lewati) {
    await SurveyToken.updateOne({ _id: stId, rapatId: r._id, dipakaiAt: null }, { $set: { dilewati: true } });
    return ok({ status: "dilewati" });
  }
  const b = surveyInput.parse(body);
  const st = await SurveyToken.findOneAndUpdate({ _id: stId, rapatId: r._id, dipakaiAt: null }, { $set: { dipakaiAt: bulatkanKeJam() } });
  if (!st) throw new HttpError(409, "Survey Anda sudah terkirim sebelumnya.");
  await SurveyRespon.create({ rapatId: r._id, ...b, masukan: b.masukan.trim(), submittedJam: bulatkanKeJam() });
  return ok({ status: "terkirim" });
});

export const dynamic = "force-dynamic";
