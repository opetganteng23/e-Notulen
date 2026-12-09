import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Lampiran } from "@/models";
import { oid, rapatUntuk } from "@/lib/rapat";
import { simpanFile } from "@/lib/storage";
import { catat, catatRingkas } from "@/lib/log";

const MAKS = 4 * 1024 * 1024; // di bawah batas body 4,5 MB Vercel
const FOTO = ["image/jpeg", "image/png", "image/webp"];
const MATERI = ["application/pdf", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"];

function dapatEdit(status: string) {
  if (!["draft", "berlangsung"].includes(status)) throw new HttpError(409, "Lampiran terkunci (sedang direview atau sudah final).");
}

export const GET = route<{ id: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id);
  const list = await Lampiran.find({ rapatId: r._id }).sort({ jenis: 1, urutan: 1, createdAt: 1 }).lean();
  return ok({ list: list.map((l) => ({ id: String(l._id), jenis: l.jenis, namaFile: l.namaFile, mime: l.mime, ukuran: l.ukuran, caption: l.caption, urutan: l.urutan })) });
});

export const POST = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  await db();
  const r = await rapatUntuk(u, id, "edit");
  dapatEdit(r.status);
  const fd = await req.formData();
  const file = fd.get("file");
  const jenis = String(fd.get("jenis") ?? "foto");
  const caption = String(fd.get("caption") ?? "").slice(0, 300);
  if (!(file instanceof File)) throw new HttpError(400, "File tidak ada.");
  if (file.size > MAKS) throw new HttpError(413, "File terlalu besar (maks. 4 MB).");
  const ok_ = jenis === "foto" ? FOTO.includes(file.type) : MATERI.includes(file.type);
  if (!ok_) throw new HttpError(400, jenis === "foto" ? "Foto harus JPG/PNG/WebP." : "Materi harus PDF atau PPT/PPTX.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (file.type === "application/pdf" && bytes.subarray(0, 5).toString() !== "%PDF-") throw new HttpError(400, "File PDF tidak valid.");
  const key = await simpanFile(`rapat/${r._id}/${jenis}`, file.name, bytes, file.type);
  const last = await Lampiran.findOne({ rapatId: r._id, jenis }).sort({ urutan: -1 }).lean();
  const l = await Lampiran.create({ rapatId: r._id, jenis, key, namaFile: file.name, mime: file.type, ukuran: file.size, caption, urutan: (last?.urutan ?? 0) + 1, diunggahOleh: u.id });
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "lampiran", detail: `Unggah ${jenis}: ${file.name}` });
  return ok({ id: String(l._id) });
});

/** Simpan urutan (drag). */
export const PUT = route<{ id: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id } = await params;
  const { urutan } = z.object({ urutan: z.array(z.string()).max(500) }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id, "edit");
  dapatEdit(r.status);
  const ids = urutan.map(oid);
  const sebelum = await Lampiran.find({ rapatId: r._id, _id: { $in: ids } }, { urutan: 1, namaFile: 1 }).sort({ urutan: 1, createdAt: 1 }).lean();
  await Promise.all(ids.map((lid, i) => Lampiran.updateOne({ _id: lid, rapatId: r._id }, { $set: { urutan: i + 1 } })));
  // NFR-5: catat urutan baru bila memang berubah
  const lamaUrut = sebelum.map((l) => String(l._id));
  const baruUrut = urutan.filter((x) => lamaUrut.includes(x));
  if (lamaUrut.join() !== baruUrut.join()) {
    const nama = new Map(sebelum.map((l) => [String(l._id), l.namaFile ?? "foto"]));
    const pindah = baruUrut.map((x, i) => ({ x, dari: lamaUrut.indexOf(x) + 1, ke: i + 1 })).filter((m) => m.dari !== m.ke);
    const detail = `Urutan foto diubah: ${pindah.map((m) => `${nama.get(m.x)} ${m.dari} ke ${m.ke}`).join(", ")}`;
    await catatRingkas({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "lampiran", detail: detail.length > 1000 ? detail.slice(0, 999) + "…" : detail }, 60_000);
  }
  return ok();
});
