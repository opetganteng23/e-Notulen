import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { clientIp, HttpError, ok, route } from "@/lib/http";
import { batasLajuBersama } from "@/lib/laju";
import { kirimEmail, appUrl } from "@/lib/mail";
import { catat } from "@/lib/log";
import { Unit, User } from "@/models";
import { daftarInput } from "@/lib/validasi";

/**
 * Pendaftaran mandiri: akun dibuat TANPA peran. Akun tanpa peran tidak melihat apa pun kecuali rapat yang
 * ia hadiri (check-in lewat QR), jadi aman langsung aktif agar peserta baru bisa daftar, masuk, lalu scan.
 * Peran (notulis, PIC, dst.) tetap hanya diberikan admin. Bawaan: perlu persetujuan admin (peserta rapat tidak butuh akun). Set DAFTAR_LANGSUNG_AKTIF=1 untuk akun langsung aktif tanpa peran.
 */
export const POST = route(async (req) => {
  const b = daftarInput.parse(await req.json());
  await db();
  const ip = clientIp(req) || "tanpa-ip";
  if (!(await batasLajuBersama(`daftar:${ip}`, 5, 60 * 60_000))) throw new HttpError(429, "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.");
  const unit = await Unit.findOne({}).sort({ createdAt: 1 }).lean();
  if (!unit) throw new HttpError(503, "Layanan belum siap. Hubungi admin.");
  const email = b.email.toLowerCase();
  const perluSetuju = process.env.DAFTAR_LANGSUNG_AKTIF !== "1";
  let baru;
  try {
    baru = await User.create({ nama: b.nama, email, nip: b.nip || null, jabatan: b.jabatan, unitId: unit._id, roles: [], aktif: !perluSetuju, menunggu: perluSetuju, passwordHash: await hashPassword(b.password) });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, "Email sudah terdaftar. Silakan masuk, atau hubungi admin bila akun belum aktif.");
    throw e;
  }
  await catat({ userId: baru._id, aktor: b.nama, aksi: "daftar", detail: perluSetuju ? `Pendaftaran mandiri ${email}, menunggu persetujuan admin` : `Pendaftaran mandiri ${email}, akun aktif tanpa peran` });
  if (!perluSetuju) return ok({ aktif: true });
  const admins = await User.find({ unitId: unit._id, aktif: true, roles: "admin" }).lean();
  await Promise.all(
    admins.map((a) => kirimEmail(a.email, `[e-Notulen AILO] Pendaftar baru: ${b.nama}`, `Halo ${a.nama},\n\n${b.nama} (${email}) mendaftar dan menunggu persetujuan.\nBuka ${appUrl("/admin/pengguna")} untuk mengaktifkan akun dan memberi peran.`).catch(() => false)),
  );
  return ok();
});
