import { Types } from "@/lib/odm";
import { User } from "@/models";
import { bisaJadiNotulis } from "@/lib/hakakses";
import type { Role } from "@/lib/klasifikasi";

export async function opsiPengguna(unitId: string, saya?: string) {
  const list = await User.find({ unitId: new Types.ObjectId(unitId), aktif: true }).sort({ nama: 1 }).lean();
  const map = (r: Role) => list.filter((u) => u.roles.includes(r)).map((u) => ({ id: String(u._id), nama: u.nama, jabatan: u.jabatan ?? "" }));
  return { notulis: list.filter((x) => bisaJadiNotulis(x.roles)).map((x) => ({ id: String(x._id), nama: `${x.nama}${x.roles.includes("notulis") ? "" : " (admin)"}${saya && String(x._id) === saya ? " (saya)" : ""}`, jabatan: x.jabatan ?? "" })), penyetuju: map("penyetuju"), semua: list.map((u) => ({ id: String(u._id), nama: u.nama, jabatan: u.jabatan ?? "", email: u.email })) };
}
