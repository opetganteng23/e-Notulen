import { Types } from "@/lib/odm";
import { requirePageUser } from "@/lib/auth";
import { Kehadiran, Rapat, Unit } from "@/models";
import { Alert, LinkButton, PageHeader } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { RapatForm } from "@/components/rapat/RapatForm";
import { opsiPengguna } from "@/lib/users";
import { dateToWibHm, dateToWibYmd } from "@/lib/time";

export const metadata = { title: "Buat rapat" };

export default async function NewRapat({ searchParams }: { searchParams: Promise<{ dari?: string }> }) {
  const u = await requirePageUser(["admin"]);
  const { dari } = await searchParams;
  const [unit, opsi] = await Promise.all([Unit.findById(u.unitId).lean(), opsiPengguna(u.unitId, u.id)]);
  // FR-A5: duplikasi rapat sebelumnya sebagai template (agenda, peserta, materi, petugas, tempat, opsi).
  const src = dari && Types.ObjectId.isValid(dari) ? await Rapat.findOne({ _id: new Types.ObjectId(dari), unitId: new Types.ObjectId(u.unitId) }).lean() : null;
  const terakhir = src ? null : await Rapat.findOne({ unitId: new Types.ObjectId(u.unitId) }, { namaRtm: 1 }).sort({ mulai: -1 }).lean();
  let undangan: string[] = src?.undangan?.filter(Boolean) ?? [];
  if (src && !undangan.length) {
    const hadir = await Kehadiran.find({ rapatId: src._id, dihapus: null }, { nama: 1 }).sort({ checkInAt: 1 }).lean();
    undangan = [...new Set(hadir.map((h) => h.nama.trim()).filter(Boolean))];
  }
  const ada = (id: unknown, list: { id: string }[]) => (list.some((x) => x.id === String(id)) ? String(id) : "");
  const awal = src
    ? {
        namaRtm: src.namaRtm,
        tanggal: dateToWibYmd(new Date()),
        jamMulai: dateToWibHm(src.mulai),
        jamSelesai: dateToWibHm(src.selesai),
        tempat: { jenis: (src.tempat?.jenis ?? "ruang") as "ruang" | "zoom" | "hybrid", ruang: src.tempat?.ruang ?? "", linkZoom: src.tempat?.linkZoom ?? "" },
        agenda: src.agenda ?? "",
        materi: src.materi ?? [],
        notulisId: ada(src.notulisId, opsi.notulis) || (opsi.notulis[0]?.id ?? ""),
        penyetujuId: ada(src.penyetujuId, opsi.penyetuju) || (opsi.penyetuju[0]?.id ?? ""),
        undangan,
        opsi: { ttdPeserta: !!src.opsi?.ttdPeserta, survey: src.opsi?.survey !== false },
      }
    : { namaRtm: "", tanggal: dateToWibYmd(new Date()), jamMulai: "09:00", jamSelesai: "10:00", tempat: { jenis: "ruang" as const, ruang: "", linkZoom: "" }, agenda: "", materi: [], notulisId: opsi.notulis[0]?.id ?? "", penyetujuId: opsi.penyetuju[0]?.id ?? "", undangan: [], opsi: { ttdPeserta: false, survey: true } };
  return (
    <div>
      <PageHeader title={src ? "Buat rapat dari susunan lama" : "Buat rapat baru"} subtitle={unit?.nama} back={{ href: src ? `/rapat/${src._id}` : "/dashboard", label: src ? src.namaRtm : "Semua rapat" }} />
      {src && <div className="mb-4"><Alert tone="info">Isian disalin dari &quot;{src.namaRtm}&quot; (agenda, materi, peserta undangan, notulis, penyetuju, tempat). Periksa tanggal dan nama rapat sebelum menyimpan.</Alert></div>}
      {terakhir && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-aksen-krem p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 text-[13px]"><b className="block text-[15px] font-semibold">Mirip RTM sebelumnya?</b>Pakai tempat, materi, dan undangan dari {terakhir.namaRtm}.</div>
          <LinkButton href={`/rapat/new?dari=${terakhir._id}`} variant="secondary" className="bg-transparent"><Ikon nama="salin" size={18} />Salin susunan</LinkButton>
        </div>
      )}
      <RapatForm key={String(src?._id ?? "baru")} notulis={opsi.notulis} penyetuju={opsi.penyetuju} awal={awal} />
    </div>
  );
}
