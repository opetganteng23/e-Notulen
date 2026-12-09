import { driver } from "@/lib/pg";
import { pastikanSemua } from "@/lib/odm";

/** Pastikan koneksi Neon/Postgres hidup dan tabel sudah ada (idempoten, di-cache per proses). */
export async function db() {
  await import("@/models"); // mendaftarkan semua model
  await pastikanSemua();
  return driver();
}
