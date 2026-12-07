import { requirePageUser } from "@/lib/auth";
import { Unit } from "@/models";
import { PageHeader } from "@/components/ui";
import { RapatForm } from "@/components/rapat/RapatForm";
import { opsiPengguna } from "@/lib/users";
import { dateToWibYmd } from "@/lib/time";

export const metadata = { title: "Buat rapat" };

export default async function NewRapat() {
  const u = await requirePageUser(["admin"]);
  const [unit, opsi] = await Promise.all([Unit.findById(u.unitId).lean(), opsiPengguna(u.unitId)]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Buat rapat baru" back={{ href: "/dashboard", label: "Dashboard" }} />
      <RapatForm
        unit={unit?.nama ?? ""}
        notulis={opsi.notulis}
        penyetuju={opsi.penyetuju}
        awal={{ namaRtm: "", tanggal: dateToWibYmd(new Date()), jamMulai: "09:00", jamSelesai: "10:00", tempat: { jenis: "ruang", ruang: "", linkZoom: "" }, agenda: "", materi: [], notulisId: opsi.notulis[0]?.id ?? "", penyetujuId: opsi.penyetuju[0]?.id ?? "", undangan: [], opsi: { ttdPeserta: false, survey: true } }}
      />
    </div>
  );
}
