import { cookies } from "next/headers";
import { Types } from "@/lib/odm";
import { db } from "@/lib/db";
import { HttpError, ok, route } from "@/lib/http";
import { SurveyRespon, SurveyToken } from "@/models";
import { surveyInput } from "@/lib/validasi";
import { surveyMasihBuka } from "@/lib/presensi";
import { rapatDariToken, svCookie } from "@/lib/publik";
import { bulatkanKeJam } from "@/lib/survey";

/** Simpan survey TANPA tautan ke peserta. Token hanya mencegah respon ganda. */
export const POST = route<{ token: string }>(async (req, { params }) => {
  const { token } = await params;
  await db();
  const r = await rapatDariToken(token);
  if (r.opsi?.survey === false) throw new HttpError(404, "Survey tidak aktif.");
  if (!surveyMasihBuka(r.selesai)) throw new HttpError(403, "Survey sudah ditutup (lebih dari 24 jam setelah rapat).");
  const stId = (await cookies()).get(svCookie(String(r._id)))?.value;
  if (!stId || !Types.ObjectId.isValid(stId)) throw new HttpError(403, "Silakan isi daftar hadir dulu dari perangkat ini.");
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
