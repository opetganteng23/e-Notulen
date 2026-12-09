// Buat/perbarui akun admin. Kredensial dari env (tidak disimpan di repo):
//   $env:DATABASE_URL="..."; $env:ADMIN_EMAIL="a@b.c"; $env:ADMIN_PASSWORD="..."; $env:ADMIN_NAMA="Nama"; npm run admin
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { Unit, User } from "@/models";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const pass = process.env.ADMIN_PASSWORD;
  if (!email || !pass) throw new Error("ADMIN_EMAIL dan ADMIN_PASSWORD wajib diisi.");
  if (!process.env.DATABASE_URL) console.warn("DATABASE_URL kosong: memakai PGlite lokal (.data/pglite).");
  await db();
  const unit =
    (await Unit.findOne({ kode: "AILO" })) ??
    (await Unit.create({ kode: "AILO", nama: "Direktorat CoE AILO", induk: "Telkom University", alamat: "Jl. Telekomunikasi No. 1, Terusan Buahbatu, Bandung 40257" }));
  const passwordHash = await bcrypt.hash(pass, 10);
  const ada = await User.findOne({ email });
  if (ada) {
    await User.updateOne({ _id: ada._id }, { $set: { passwordHash, aktif: true, roles: ["admin"], unitId: unit._id } });
    console.log(`Akun ${email} diperbarui: admin, kata sandi diganti.`);
  } else {
    await User.create({ nama: process.env.ADMIN_NAMA || email.split("@")[0], email, jabatan: "Admin", unitId: unit._id, roles: ["admin"], passwordHash, aktif: true });
    console.log(`Akun ${email} dibuat sebagai admin unit ${unit.kode}.`);
  }
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
