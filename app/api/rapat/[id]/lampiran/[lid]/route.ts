import { z } from "zod";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { HttpError, ok, route } from "@/lib/http";
import { Lampiran } from "@/models";
import { oid, rapatUntuk } from "@/lib/rapat";
import { hapusFile } from "@/lib/storage";
import { catat } from "@/lib/log";

export const PATCH = route<{ id: string; lid: string }>(async (req, { params }) => {
  const u = await requireApiUser();
  const { id, lid } = await params;
  const { caption } = z.object({ caption: z.string().max(300) }).parse(await req.json());
  await db();
  const r = await rapatUntuk(u, id, "edit");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Lampiran terkunci.");
  const l = await Lampiran.findOneAndUpdate({ _id: oid(lid), rapatId: r._id }, { $set: { caption } });
  if (!l) throw new HttpError(404, "Lampiran tidak ditemukan.");
  if ((l.caption ?? "") !== caption) {
    const pendek = (s: string) => (s ? `"${s.length > 80 ? s.slice(0, 79) + "…" : s}"` : "(kosong)");
    await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "lampiran", detail: `Caption ${l.jenis} ${l.namaFile} diubah: dari ${pendek(l.caption ?? "")} menjadi ${pendek(caption)}` });
  }
  return ok();
});

export const DELETE = route<{ id: string; lid: string }>(async (_req, { params }) => {
  const u = await requireApiUser();
  const { id, lid } = await params;
  await db();
  const r = await rapatUntuk(u, id, "edit");
  if (!["draft", "berlangsung"].includes(r.status)) throw new HttpError(409, "Lampiran terkunci.");
  const l = await Lampiran.findOneAndDelete({ _id: oid(lid), rapatId: r._id });
  if (!l) throw new HttpError(404, "Lampiran tidak ditemukan.");
  await hapusFile(l.key);
  await catat({ rapatId: r._id, userId: u.id, aktor: u.nama, aksi: "lampiran", detail: `Hapus ${l.jenis}: ${l.namaFile}` });
  return ok();
});
