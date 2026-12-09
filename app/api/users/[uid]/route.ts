import { db } from "@/lib/db";
import { hashPassword, requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { User } from "@/models";
import { oid } from "@/lib/rapat";
import { userInput } from "@/lib/validasi";
import { tolakAuditorBaru } from "@/lib/hakakses";

export const PATCH = route<{ uid: string }>(async (req, { params }) => {
  const u = await requireApiUser(["admin"]);
  const { uid } = await params;
  const b = userInput.parse(await req.json());
  await db();
  const t = await User.findOne({ _id: oid(uid), unitId: u.unitId });
  if (!t) throw new HttpError(404, "Pengguna tidak ditemukan.");
  tolakAuditorBaru(b.roles, t.roles);
  if (uid === u.id && (!b.aktif || !b.roles.includes("admin"))) throw new HttpError(400, "Anda tidak bisa mencabut akses admin akun sendiri.");
  Object.assign(t, { nama: b.nama, email: b.email.toLowerCase(), nip: b.nip || null, jabatan: b.jabatan, roles: b.roles, aktif: b.aktif, menunggu: false });
  if (b.password) t.passwordHash = await hashPassword(b.password);
  try {
    await t.save();
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "Email sudah dipakai.");
    throw e;
  }
  return ok();
});
