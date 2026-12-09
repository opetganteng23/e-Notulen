import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { clientIp, HttpError, ok, route } from "@/lib/http";
import { batasLajuBersama } from "@/lib/laju";
import { kirimEmail, appUrl } from "@/lib/mail";
import { catat } from "@/lib/log";
import { Unit, User } from "@/models";
import { daftarInput } from "@/lib/validasi";

/** Pendaftaran mandiri: akun dibuat nonaktif tanpa peran, baru bisa login setelah disetujui admin unit. */
export const POST = route(async (req) => {
  const b = daftarInput.parse(await req.json());
  await db();
  const ip = clientIp(req) || "tanpa-ip";
  if (!(await batasLajuBersama(`daftar:${ip}`, 5, 60 * 60_000))) throw new HttpError(429, "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.");
  const unit = await Unit.findOne({}).sort({ createdAt: 1 }).lean();
  if (!unit) throw new HttpError(503, "Layanan belum siap. Hubungi admin.");
  const email = b.email.toLowerCase();
  let baru;
  try {
    baru = await User.create({ nama: b.nama, email, nip: b.nip || null, jabatan: b.jabatan, unitId: unit._id, roles: [], aktif: false, menunggu: true, passwordHash: await hashPassword(b.password) });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "Email sudah terdaftar. Silakan masuk, atau hubungi admin bila akun belum aktif.");
    throw e;
  }
  await catat({ userId: baru._id, aktor: b.nama, aksi: "daftar", detail: `Pendaftaran mandiri ${email}, menunggu persetujuan admin` });
  const admins = await User.find({ unitId: unit._id, aktif: true, roles: "admin" }).lean();
  await Promise.all(
    admins.map((a) => kirimEmail(a.email, `[e-Notulen AILO] Pendaftar baru: ${b.nama}`, `Halo ${a.nama},\n\n${b.nama} (${email}) mendaftar dan menunggu persetujuan.\nBuka ${appUrl("/admin/pengguna")} untuk mengaktifkan akun dan memberi peran.`).catch(() => false)),
  );
  return ok();
});
