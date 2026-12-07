import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { ok, route } from "@/lib/http";
import { Kehadiran, SurveyToken } from "@/models";
import { rapatUntuk } from "@/lib/rapat";
import { presensiAktif } from "@/lib/presensi";

/** Jumlah hadir live (dipolling tiap 5 detik). */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  const [total, terakhir, survey] = await Promise.all([
    Kehadiran.countDocuments({ rapatId: r._id, dihapus: null }),
    Kehadiran.findOne({ rapatId: r._id, dihapus: null }).sort({ checkInAt: -1 }).lean(),
    SurveyToken.countDocuments({ rapatId: r._id, dipakaiAt: { $ne: null } }),
  ]);
  return ok({ total, survey, aktif: presensiAktif(r.presensi ?? {}, r.status), terakhir: terakhir ? { nama: terakhir.nama, at: terakhir.checkInAt } : null });
});
