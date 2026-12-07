import { Types } from "mongoose";
import { User } from "@/models";

export async function opsiPengguna(unitId: string) {
  const list = await User.find({ unitId: new Types.ObjectId(unitId), aktif: true }).sort({ nama: 1 }).lean();
  const map = (r: string) => list.filter((u) => u.roles.includes(r)).map((u) => ({ id: String(u._id), nama: u.nama, jabatan: u.jabatan ?? "" }));
  return { notulis: map("notulis"), penyetuju: map("penyetuju"), semua: list.map((u) => ({ id: String(u._id), nama: u.nama, jabatan: u.jabatan ?? "", email: u.email })) };
}
