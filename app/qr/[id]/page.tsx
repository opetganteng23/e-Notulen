import { notFound } from "next/navigation";
import { Types } from "@/lib/odm";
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
  if (!r || !(await bolehLihat(u, r))) notFound();
  const link = linkPresensi(r.presensi!.token);
  const qr = await qrDataUrl(link, 900);
  const aktif = presensiAktif(r.presensi ?? {}, r.status);
  const [total, survey] = await Promise.all([Kehadiran.countDocuments({ rapatId: r._id, dihapus: null }), SurveyToken.countDocuments({ rapatId: r._id, dipakaiAt: { $ne: null } })]);
  return (
    <div className="panel-gelap flex min-h-dvh flex-col items-center justify-center gap-[clamp(0.5rem,2dvh,1.25rem)] p-4 text-center sm:p-8">
      <h1 className="text-[clamp(1.25rem,4dvh,2.5rem)] font-bold leading-tight text-white">{r.namaRtm}</h1>
      <p className="text-base sm:text-xl">Pindai dengan kamera ponsel untuk mengisi daftar hadir</p>
      <img src={qr} alt="QR presensi" className="aspect-square w-[min(82vw,58dvh)] rounded-3xl bg-white p-[2dvh]" />
      <p className="break-all text-lg font-semibold text-white sm:text-2xl">{link.replace(/^https?:\/\//, "")}</p>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-2xl bg-white px-6 py-3 text-left text-slate-900">
        <LiveCount rapatId={id} aktif={aktif} tampilSurvei={r.opsi?.survey !== false} awal={{ total, survey, terakhir: null }} />
        <p className="text-sm"><b className="flex items-center gap-1.5 font-semibold"><span aria-hidden className={`h-2.5 w-2.5 rounded-full ${aktif ? "g-denyut bg-[#1e8a5a]" : "bg-slate-400"}`} />{aktif ? "Presensi dibuka" : "Presensi ditutup"}</b>{fmtJam(r.presensi!.bukaAt!)} sampai {fmtJam(r.presensi!.tutupAt!)} WIB</p>
      </div>
    </div>
  );
}
