import { z } from "zod";
import { db } from "@/lib/db";
import { punya, requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Rapat, TindakLanjut, poinOf } from "@/models";
import { bolehLihat, isAdminUnit, isNotulis, oid } from "@/lib/rapat";
import { simpanFile } from "@/lib/storage";
import { catat } from "@/lib/log";

const MAKS = 4 * 1024 * 1024; // di bawah batas body 4,5 MB Vercel
const BUKTI_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
const input = z.object({ rapatId: z.string(), poinId: z.string(), status: z.enum(["Open", "On Progress", "Selesai"]), catatan: z.string().max(2000).default("") });

/**
 * Update tindak lanjut (FR-G2): tidak mengubah poin yang terkunci di PDF, hanya menambah riwayat.
 * Terima JSON, atau multipart/form-data bila PIC melampirkan file bukti (field "bukti").
 */
export const POST = route(async (req) => {
  const u = await requireApiUser();
  let file: File | null = null;
  let raw: unknown;
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const fd = await req.formData();
    const f = fd.get("bukti");
    if (f instanceof File && f.size > 0) file = f;
    raw = { rapatId: fd.get("rapatId"), poinId: fd.get("poinId"), status: fd.get("status"), catatan: fd.get("catatan") ?? "" };
  } else raw = await req.json();
  const b = input.parse(raw);
  if (file) {
    if (file.size > MAKS) throw new HttpError(413, "File bukti terlalu besar (maks. 4 MB).");
    if (!BUKTI_MIME.includes(file.type)) throw new HttpError(400, "Bukti harus PDF, gambar (JPG/PNG/WebP), atau dokumen Office (DOCX/XLSX/PPTX).");
  }
  await db();
  const r = await Rapat.findById(oid(b.rapatId)).lean();
  if (!r || !(await bolehLihat(u, r))) throw new HttpError(404, "Rapat tidak ditemukan.");
  if (!["menunggu_ttd", "closed"].includes(r.status)) throw new HttpError(409, "Tindak lanjut dicatat setelah notulensi disetujui. Sebelum itu ubah langsung di notulensi.");
  const p = poinOf(r).find((x) => String(x._id) === b.poinId);
  if (!p) throw new HttpError(404, "Poin tidak ditemukan.");
  const pic = p.pic?.userId && String(p.pic.userId) === u.id;
  if (!pic && !isNotulis(u, r) && !isAdminUnit(u, r)) throw new HttpError(403, "Hanya PIC poin ini, notulis, atau admin yang bisa memperbarui.");
  if (punya(u, "auditor") && !pic && !isAdminUnit(u, r) && !isNotulis(u, r)) throw new HttpError(403, "Auditor hanya membaca.");
  let buktiKey: string | null = null;
  if (file) {
    const bytes = Buffer.from(await file.arrayBuffer());
    if (file.type === "application/pdf" && bytes.subarray(0, 5).toString() !== "%PDF-") throw new HttpError(400, "File PDF tidak valid.");
    buktiKey = await simpanFile(`rapat/${r._id}/bukti`, file.name, bytes, file.type);
  }
  await TindakLanjut.create({
    rapatId: r._id,
    poinId: p._id,
    status: b.status,
    catatan: b.catatan,
    buktiKey,
    buktiNama: file ? file.name.slice(-120) : null,
    oleh: pic ? u.nama : `${u.nama} (atas nama PIC ${p.pic?.nama || ""})`,
  });
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "tindak_lanjut", detail: `Poin "${p.topik}": ${b.status}${b.catatan ? ` · ${b.catatan}` : ""}${file ? ` · bukti: ${file.name}` : ""}` });
  return ok();
});
