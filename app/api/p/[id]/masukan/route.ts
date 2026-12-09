import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError, ok, route } from "@/lib/http";
import { Kehadiran, Masukan, Rapat } from "@/models";
import { Types } from "@/lib/odm";
import { sesiPeserta } from "@/lib/peserta";
import { batasLajuBersama } from "@/lib/laju";

const MAKS_PER_PESERTA = 10;
const input = z.object({ teks: z.string().trim().min(5, "Masukan minimal 5 karakter").max(1000, "Masukan maksimal 1000 karakter"), poinNo: z.number().int().min(1).max(200).nullable().default(null), website: z.string().max(0).optional() });

/** Peserta (tanpa akun) mengirim masukan atas notulen. Syarat: sesi peserta rapat ini. Masuk antrean, notulis yang memeriksa. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const { id } = await params;
  const kid = Types.ObjectId.isValid(id) ? await sesiPeserta(id) : null;
  if (!kid || !Types.ObjectId.isValid(kid)) throw new HttpError(403, "Isi daftar hadir lewat QR rapat ini dulu.");
  await db();
  const h = await Kehadiran.findOne({ _id: new Types.ObjectId(kid), rapatId: new Types.ObjectId(id), dihapus: null }).lean();
  if (!h) throw new HttpError(403, "Kehadiran Anda tidak ditemukan. Pindai ulang QR rapat.");
  if (!(await batasLajuBersama(`msk:${kid}`, 5, 10 * 60_000))) throw new HttpError(429, "Terlalu banyak kiriman. Coba lagi beberapa menit lagi.");
  const b = input.parse(await req.json());
  if (b.website) throw new HttpError(400, "Permintaan ditolak.");
  const r = await Rapat.findById(id, { status: 1 }).lean();
  if (!r || r.status === "closed") throw new HttpError(409, "Rapat ini sudah ditutup, masukan tidak diterima lagi.");
  if ((await Masukan.countDocuments({ rapatId: h.rapatId, kehadiranId: h._id })) >= MAKS_PER_PESERTA) throw new HttpError(409, `Maksimal ${MAKS_PER_PESERTA} masukan per peserta.`);
  await Masukan.create({ rapatId: h.rapatId, kehadiranId: h._id, nama: h.nama, poinNo: b.poinNo, teks: b.teks });
  return ok();
});
