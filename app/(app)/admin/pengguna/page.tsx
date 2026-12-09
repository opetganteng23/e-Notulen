import { Types } from "@/lib/odm";
import { requirePageUser } from "@/lib/auth";
import { Unit, User } from "@/models";
import { PageHeader } from "@/components/ui";
import { PenggunaClient } from "./PenggunaClient";

export const metadata = { title: "Pengguna" };

export default async function Pengguna() {
  const u = await requirePageUser(["admin"]);
  // Hanya pengguna unit admin yang tampil
  const [list, unit] = await Promise.all([User.find({ unitId: new Types.ObjectId(u.unitId) }).sort({ nama: 1 }).lean(), Unit.findById(u.unitId, { nama: 1 }).lean()]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Pengguna" subtitle="Akun admin, notulis, penyetuju, PIC, dan auditor di unit Anda. Peserta rapat tidak perlu akun." />
      <PenggunaClient
        saya={u.id}
        unit={unit?.nama ?? "-"}
        list={list.map((x) => ({ id: String(x._id), nama: x.nama, email: x.email, nip: x.nip ?? "", jabatan: x.jabatan ?? "", roles: x.roles as string[], aktif: x.aktif, menunggu: !!x.menunggu }))}
      />
    </div>
  );
}
