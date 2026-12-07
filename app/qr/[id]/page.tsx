import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { requirePageUser } from "@/lib/auth";
import { Rapat } from "@/models";
import { bolehLihat } from "@/lib/rapat";
import { linkPresensi, qrDataUrl } from "@/lib/qr";
import { presensiAktif } from "@/lib/presensi";
import { fmtJam } from "@/lib/time";
import { LiveCount } from "@/components/rapat/LiveCount";
import { Kehadiran, SurveyToken } from "@/models";

export const metadata = { title: "QR presensi" };

/** Layar penuh untuk proyektor. */
export default async function QrFull({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requirePageUser(undefined, `/qr/${id}`);
  if (!Types.ObjectId.isValid(id)) notFound();
  const r = await Rapat.findById(id).lean();
  if (!r || !bolehLihat(u, r)) notFound();
  const link = linkPresensi(r.presensi!.token);
  const qr = await qrDataUrl(link, 900);
  const aktif = presensiAktif(r.presensi ?? {}, r.status);
  const [total, survey] = await Promise.all([Kehadiran.countDocuments({ rapatId: r._id, dihapus: null }), SurveyToken.countDocuments({ rapatId: r._id, dipakaiAt: { $ne: null } })]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white p-4 text-center sm:p-8">
      <h1 className="text-2xl font-semibold sm:text-4xl">{r.namaRtm}</h1>
      <p className="text-base text-slate-600 sm:text-xl">Pindai QR untuk mengisi daftar hadir dan survey · tanpa login</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="QR presensi" className="aspect-square w-[min(80vw,70vh)]" />
      <p className="break-all text-lg font-medium sm:text-2xl">{link.replace(/^https?:\/\//, "")}</p>
      <p className={aktif ? "text-emerald-700" : "text-slate-500"}>{aktif ? "Presensi dibuka" : "Presensi tidak aktif"} · {fmtJam(r.presensi!.bukaAt!)}–{fmtJam(r.presensi!.tutupAt!)} WIB</p>
      <div className="w-64"><LiveCount rapatId={id} aktif={aktif} awal={{ total, survey, terakhir: null }} /></div>
    </div>
  );
}
