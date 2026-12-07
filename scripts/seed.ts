// Isi data awal: unit AILO + pengguna contoh tiap peran. Jalankan: npm run seed
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { Unit, User, Rapat } from "@/models";
import { tokenBase62 } from "@/lib/token";
import { jendelaDefault } from "@/lib/presensi";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI belum diatur");
  await mongoose.connect(uri);
  await Promise.all([Unit.syncIndexes(), User.syncIndexes(), Rapat.syncIndexes()]);
  const unit =
    (await Unit.findOne({ kode: "AILO" })) ??
    (await Unit.create({ kode: "AILO", nama: "Direktorat CoE AILO", induk: "Telkom University", alamat: "Jl. Telekomunikasi No. 1, Terusan Buahbatu, Bandung 40257" }));
  const pass = process.env.SEED_PASSWORD || "Password123!";
  const hash = await bcrypt.hash(pass, 10);
  const users = [
    { nama: "Admin AILO", email: "admin@ailo.test", jabatan: "Staf Sekretariat AILO", roles: ["admin"] },
    { nama: "Indra Aulia", email: "indra@ailo.test", jabatan: "Notulis", roles: ["notulis", "pic"] },
    { nama: "Agus Pratondo", email: "agus@ailo.test", jabatan: "Direktur AILO", roles: ["penyetuju", "pic"] },
    { nama: "Fadhilah Az-Zahra", email: "fadhilah@ailo.test", jabatan: "Staf AILO", roles: ["pic"] },
    { nama: "Auditor SPM", email: "auditor@ailo.test", jabatan: "Auditor Internal SPM", roles: ["auditor"] },
  ];
  for (const u of users) {
    await User.updateOne({ email: u.email }, { $setOnInsert: { ...u, unitId: unit._id, passwordHash: hash, aktif: true } }, { upsert: true });
  }
  if (process.argv.includes("--contoh") && !(await Rapat.exists({ namaRtm: "Rapat RTM II 2026 (contoh)" }))) {
    const notulis = await User.findOne({ email: "indra@ailo.test" });
    const penyetuju = await User.findOne({ email: "agus@ailo.test" });
    const mulai = new Date(Date.now() - 10 * 60_000);
    const selesai = new Date(Date.now() + 50 * 60_000);
    await Rapat.create({
      unitId: unit._id, namaRtm: "Rapat RTM II 2026 (contoh)", mulai, selesai,
      tempat: { jenis: "zoom", ruang: "", linkZoom: "https://zoom.us/" }, agenda: "Evaluasi sasaran mutu semester",
      materi: [1, 3, 5, 6, 7, 11], notulisId: notulis!._id, penyetujuId: penyetuju!._id, status: "berlangsung",
      presensi: { token: tokenBase62(12), ...jendelaDefault(mulai, selesai), override: "auto" },
      poin: [{ no: 1, topik: "Persiapan webinar", pembahasan: "Memastikan narasumber sudah mengirim PPT materi", klasifikasiNo: 11, rencanaTindakan: "Follow up narasumber yang belum mengirim PPT", luaran: "PPT materi", pic: { nama: "Fadhilah Az-Zahra" }, target: new Date(Date.now() + 3 * 864e5), status: "On Progress" }],
    });
  }
  console.log(`Seed selesai. Login: admin@ailo.test / indra@ailo.test / agus@ailo.test / auditor@ailo.test, kata sandi: ${pass}`);
  await mongoose.disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
