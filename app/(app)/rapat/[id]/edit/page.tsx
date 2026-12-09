import { notFound, redirect } from "next/navigation";
import { Types } from "@/lib/odm";
import { requirePageUser } from "@/lib/auth";
import { Rapat, Unit } from "@/models";
import { PageHeader } from "@/components/ui";
import { RapatForm } from "@/components/rapat/RapatForm";
import { opsiPengguna } from "@/lib/users";
import { dateToWibHm, dateToWibYmd } from "@/lib/time";
import { isAdminUnit } from "@/lib/rapat";

export default async function EditRapat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requirePageUser(["admin"]);
  if (!Types.ObjectId.isValid(id)) notFound();
  const r = await Rapat.findById(id).lean();
  if (!r || !isAdminUnit(u, r)) notFound();
  if (!["draft", "berlangsung"].includes(r.status)) redirect(`/rapat/${id}`);
  const [unit, opsi] = await Promise.all([Unit.findById(u.unitId).lean(), opsiPengguna(u.unitId, u.id)]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Ubah identitas rapat" back={{ href: `/rapat/${id}`, label: r.namaRtm }} />
      <RapatForm
        unit={unit?.nama ?? ""}
        notulis={opsi.notulis}
        penyetuju={opsi.penyetuju}
        awal={{
          id, status: r.status, namaRtm: r.namaRtm, tanggal: dateToWibYmd(r.mulai), jamMulai: dateToWibHm(r.mulai), jamSelesai: dateToWibHm(r.selesai),
          tempat: { jenis: (r.tempat?.jenis ?? "ruang") as "ruang", ruang: r.tempat?.ruang ?? "", linkZoom: r.tempat?.linkZoom ?? "" },
          agenda: r.agenda ?? "", materi: r.materi ?? [], notulisId: String(r.notulisId), penyetujuId: String(r.penyetujuId), undangan: r.undangan ?? [],
          opsi: { ttdPeserta: !!r.opsi?.ttdPeserta, survey: r.opsi?.survey !== false },
        }}
      />
    </div>
  );
}
